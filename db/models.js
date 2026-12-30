const { Schema, model } = require("mongoose");
const id = (ref) => ({ type: Schema.Types.ObjectId, ref });
const text = { type: String, required: true, trim: true, maxlength: 2000 };

exports.User = model("User", new Schema({
  username: { ...text, unique: true },
  salt: String, hash: String,
  role: { type: String, enum: ["student", "teacher"], required: true },
  name: text,
  info: [String],
  payments: [{ item: String, status: String }],
  records: [{ type: { type: String }, text: String }],
  insurance: [{ plan: String, status: String }],
}));
// Logins expire after 8 hours (MongoDB deletes them automatically)
exports.Session = model("Session", new Schema({
  token: { type: String, unique: true },
  user: id("User"),
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 8 },
}));
exports.Event = model("Event", new Schema({ title: text, date: text, text: text }));
exports.Slot = model("Slot", new Schema({
  owner: id("User"), d: { type: Number, min: 0, max: 6 }, p: { type: Number, min: 0, max: 4 },
  c: String, r: String, b: String, t: String,
}));
exports.Course = model("Course", new Schema({
  code: { ...text, unique: true }, name: text, teacher: id("User"),
  students: [{ user: id("User"), grade: { type: Number, min: 0, max: 100 } }],
}));
const attendance = new Schema({ course: id("Course"), student: id("User"), date: String, present: Boolean });
attendance.index({ course: 1, student: 1, date: 1 }, { unique: true });
exports.Attendance = model("Attendance", attendance);
// kind: chat (teachers), notice (to a course), direct (student to teacher)
exports.Message = model("Message", new Schema(
  { kind: String, from: id("User"), to: id("User"), course: id("Course"), text },
  { timestamps: true }
));
exports.Activity = model("Activity", new Schema({ name: text, open: Boolean, participants: [id("User")] }));
exports.Application = model("Application", new Schema(
  { name: text, email: text, program: text, message: { type: String, maxlength: 2000 } },
  { timestamps: true }
));
