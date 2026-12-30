// server.js: connects to MongoDB, serves the API and the website
const express = require("express");
const path = require("path");
const crypto = require("crypto");
const connect = require("./db/connect");
const M = require("./db/models");
const password = require("./db/password");

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "20kb" }));

// Passes async errors to the error handler at the bottom
const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const fail = (res, code, error) => res.status(code).json({ error });
const tokenOf = (req) => (/(?:^|; )sid=([a-f0-9]+)/.exec(req.headers.cookie || "") || [])[1];
const cookie = { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" };
const str = (v) => (typeof v === "string" ? v.trim() : "");

// Only lets a request through if the user is logged in (and has the right role)
const need = (role) => h(async (req, res, next) => {
  const token = tokenOf(req);
  const s = token && (await M.Session.findOne({ token }).populate("user"));
  if (!s || !s.user) return fail(res, 401, "Please log in");
  if (role && s.user.role !== role) return fail(res, 403, "Not allowed");
  req.user = s.user;
  next();
});
const profile = (u) => ({ name: u.name, role: u.role, info: u.info });

/* ---- Public ---- */
app.get("/api/events", h(async (req, res) => {
  const rows = await M.Event.find().sort("_id");
  res.json(rows.map((e) => ({ id: e.id, title: e.title, date: e.date, text: e.text })));
}));
app.post("/api/applications", h(async (req, res) => {
  const b = req.body || {};
  await M.Application.create({ name: str(b.name), email: str(b.email), program: str(b.program), message: str(b.message) });
  res.status(201).json({ ok: true });
}));

/* ---- Login ---- */
const tries = new Map(); // simple limit: 10 attempts per address per 15 minutes
app.post("/api/login", h(async (req, res) => {
  const now = Date.now();
  let t = tries.get(req.ip);
  if (!t || now > t.until) tries.set(req.ip, (t = { n: 0, until: now + 15 * 60000 }));
  if (++t.n > 10) return fail(res, 429, "Too many attempts. Try again later.");

  const b = req.body || {};
  const user = await M.User.findOne({ username: str(b.username), role: str(b.role) });
  if (!user || !password.check(b.password, user)) return fail(res, 401, "Wrong username or password.");
  const token = crypto.randomBytes(32).toString("hex");
  await M.Session.create({ token, user: user._id });
  res.cookie("sid", token, cookie).json(profile(user));
}));
app.post("/api/logout", h(async (req, res) => {
  const token = tokenOf(req);
  if (token) await M.Session.deleteOne({ token });
  res.clearCookie("sid", cookie).json({ ok: true });
}));
app.get("/api/me", need(), (req, res) => res.json(profile(req.user)));
app.get("/api/schedule", need(), h(async (req, res) => {
  res.json(await M.Slot.find({ owner: req.user._id }));
}));

/* ---- Student ---- */
app.get("/api/student", need("student"), h(async (req, res) => {
  const me = req.user._id;
  const courses = await M.Course.find({ "students.user": me }).populate("teacher", "name");
  const marks = await M.Attendance.find({ student: me });
  const notices = await M.Message.find({ kind: "notice", course: { $in: courses.map((c) => c._id) } })
    .sort("-createdAt").populate("from", "name");
  const sent = await M.Message.find({ kind: "direct", from: me }).sort("createdAt").populate("to", "name");
  const activities = await M.Activity.find();
  res.json({
    courses: courses.map((c) => {
      const mine = marks.filter((a) => String(a.course) === c.id);
      return {
        name: c.name, teacher: c.teacher.name, teacherId: c.teacher.id,
        total: mine.length, attended: mine.filter((a) => a.present).length,
        grade: c.students.find((s) => String(s.user) === String(me)).grade,
      };
    }),
    notices: notices.map((n) => [n.from.name, n.text]),
    sent: sent.map((m) => [m.to.name, m.text]),
    payments: req.user.payments, records: req.user.records, insurance: req.user.insurance,
    activities: activities.map((a) => ({ id: a.id, name: a.name, open: a.open, joined: a.participants.some((p) => String(p) === String(me)) })),
  });
}));
app.post("/api/student/activities/:id", need("student"), h(async (req, res) => {
  const change = req.body.join === true ? "$addToSet" : "$pull";
  await M.Activity.updateOne({ _id: req.params.id, open: true }, { [change]: { participants: req.user._id } });
  res.json({ ok: true });
}));
app.post("/api/student/messages", need("student"), h(async (req, res) => {
  const to = str(req.body.to);
  // students may only write to their own teachers
  if (!(await M.Course.exists({ teacher: to, "students.user": req.user._id }))) return fail(res, 403, "Not your teacher");
  await M.Message.create({ kind: "direct", from: req.user._id, to, text: str(req.body.text) });
  res.status(201).json({ ok: true });
}));

/* ---- Teacher ---- */
const ownCourse = async (req) => M.Course.findOne({ code: str(req.body.code), teacher: req.user._id });

app.get("/api/teacher", need("teacher"), h(async (req, res) => {
  const me = req.user._id;
  const courses = await M.Course.find({ teacher: me }).populate("students.user", "name");
  const date = str(req.query.date);
  const marks = await M.Attendance.find({ date, course: { $in: courses.map((c) => c._id) } });
  const msgs = (q) => M.Message.find(q).sort("createdAt").populate("from course", "name code");
  const [chat, sent, reports] = await Promise.all([
    msgs({ kind: "chat" }), msgs({ kind: "notice", from: me }), msgs({ kind: "direct", to: me }),
  ]);
  res.json({
    classes: courses.map((c) => ({
      code: c.code, name: c.name,
      students: c.students.map((s) => ({
        id: s.user.id, name: s.user.name, grade: s.grade,
        present: marks.find((a) => String(a.course) === c.id && String(a.student) === s.user.id)?.present,
      })),
    })),
    chat: chat.map((m) => [m.from.name, m.text]),
    sent: sent.map((m) => ["To " + m.course.code, m.text]),
    reports: reports.map((m) => [m.from.name, m.text]),
  });
}));
app.put("/api/teacher/attendance", need("teacher"), h(async (req, res) => {
  const course = await ownCourse(req);
  const { student, date, present } = req.body;
  if (!course || !course.students.some((s) => String(s.user) === student) || !/^\d{4}-\d\d-\d\d$/.test(date))
    return fail(res, 400, "Invalid attendance");
  await M.Attendance.updateOne({ course: course._id, student, date }, { present: present === true }, { upsert: true });
  res.json({ ok: true });
}));
app.put("/api/teacher/grade", need("teacher"), h(async (req, res) => {
  const course = await ownCourse(req);
  const entry = course?.students.find((s) => String(s.user) === req.body.student);
  if (!entry) return fail(res, 400, "Invalid student");
  entry.grade = req.body.grade === "" ? undefined : Number(req.body.grade);
  await course.save();
  res.json({ ok: true });
}));
app.post("/api/teacher/chat", need("teacher"), h(async (req, res) => {
  await M.Message.create({ kind: "chat", from: req.user._id, text: str(req.body.text) });
  res.status(201).json({ ok: true });
}));
app.post("/api/teacher/notices", need("teacher"), h(async (req, res) => {
  const q = { teacher: req.user._id };
  if (req.body.code !== "all") q.code = str(req.body.code);
  const courses = await M.Course.find(q);
  if (!courses.length) return fail(res, 400, "No such class");
  await M.Message.create(courses.map((c) => ({ kind: "notice", from: req.user._id, course: c._id, text: str(req.body.text) })));
  res.status(201).json({ ok: true });
}));

app.use(express.static(path.join(__dirname, "public")));
app.use((err, req, res, next) => {
  const bad = err.name === "ValidationError" || err.name === "CastError" || err.status === 400;
  if (!bad) console.error(err);
  fail(res, bad ? 400 : 500, bad ? "Please check what you entered." : "Server error");
});

connect()
  .then(() => app.listen(PORT, () => console.log("Site running at http://localhost:" + PORT)))
  .catch((e) => { console.error("Could not connect to MongoDB:", e.message); process.exit(1); });
