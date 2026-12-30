// Fills the database with sample data. WARNING: erases what is there. Run: npm run seed
const connect = require("./connect");
const mongoose = require("mongoose");
const M = require("./models");
const { make } = require("./password");

(async () => {
  await connect();
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(M).map((m) => m.createIndexes()));

  const user = (username, role, name, info, extra) =>
    M.User.create({ username, role, name, info, ...make("demo"), ...extra });
  const li = await user("teacher1", "teacher", "Prof. Li Wei", ["School of Computer Science"]);
  const zhou = await user("teacher2", "teacher", "Prof. Zhou", ["School of Foreign Languages"]);
  const stu = await user("student1", "student", "Student One", ["ID 2024001", "Computer Science"], {
    payments: [{ item: "Tuition, semester 1", status: "Paid" }, { item: "Dormitory fee", status: "Unpaid" }],
    records: [{ type: "Reward", text: "Excellent attendance award" }],
    insurance: [{ plan: "Medical insurance", status: "Active" }, { plan: "Accident insurance", status: "Active" }],
  });

  const course = (code, name, t) => M.Course.create({ code, name, teacher: t._id, students: [{ user: stu._id }] });
  await course("CS101", "Intro to Programming", li);
  await course("CS204", "Data Structures", li);
  await course("EN101", "College English", zhou);

  const rows = [
    [0, 0, "Intro to Programming", "Room 201", "Building A", li],
    [0, 2, "College English", "Room 302", "Building C", zhou],
    [1, 1, "Data Structures", "Room 105", "Building B", li],
    [3, 0, "Intro to Programming", "Room 201", "Building A", li],
  ];
  for (const [d, p, c, r, b, t] of rows) {
    await M.Slot.create({ owner: stu._id, d, p, c, r, b, t: t.name });
    await M.Slot.create({ owner: t._id, d, p, c, r, b, t: "Class CS-2301" });
  }

  const sample = "Sample entry. Replace with the real event description.";
  await M.Event.create(["Open day for new applicants", "Research seminar", "Campus career fair"]
    .map((title) => ({ title, date: "Date to be announced", text: sample })));
  await M.Activity.create([{ name: "Welcome Day", open: false, participants: [stu._id] },
    { name: "Winter Sports Day", open: true }, { name: "Career Fair", open: true }]);

  console.log("Seeded. Logins: student1 / demo, teacher1 / demo, teacher2 / demo");
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
