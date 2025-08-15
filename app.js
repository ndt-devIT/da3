const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/groups", require("./routes/group.routes"));
app.use("/api/events", require("./routes/event.routes"));
app.use("/api/attendances", require("./routes/attendance.routes"));
// 404 fallback
app.use((req, res, next) => {
  res.status(404).json({ message: "Route not found" });
});

module.exports = app;
