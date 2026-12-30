const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

module.exports = () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is missing. Copy .env.example to .env");
  return mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
};
