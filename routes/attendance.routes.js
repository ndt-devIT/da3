// routes/attendance.routes.js
const express = require('express');
const router = express.Router();
const attendanceController = require("../controllers/attendance.controller");
const eventController = require("../controllers/event.controller");
const authMiddleware = require("../middlewares/auth.middleware");

router.post('/', authMiddleware.verifyToken, attendanceController.markAttendance);
router.get('/group-joined', authMiddleware.verifyToken, eventController.getEventsOfJoinedGroups);

router.get('/:event_id/users', authMiddleware.verifyToken, attendanceController.getAttendanceUsers);

router.post('/gps', authMiddleware.verifyToken, attendanceController.markAttendanceByGPS);
router.post('/nfc', authMiddleware.verifyToken, attendanceController.markAttendanceByNFC);
router.post('/face', authMiddleware.verifyToken, attendanceController.markAttendanceByFace);
router.post('/count/:event_id', authMiddleware.verifyToken, attendanceController.getAttendanceCount);
module.exports = router;
