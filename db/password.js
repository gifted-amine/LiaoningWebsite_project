const crypto = require("crypto");
const hashOf = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString("hex");

exports.make = (pw) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return { salt, hash: hashOf(pw, salt) };
};
exports.check = (pw, user) =>
  crypto.timingSafeEqual(Buffer.from(hashOf(pw, user.salt), "hex"), Buffer.from(user.hash, "hex"));
