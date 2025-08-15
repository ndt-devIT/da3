const express = require("express");
const router = express.Router();
const eventController = require("../controllers/event.controller");
const { verifyToken } = require("../middlewares/auth.middleware");

// Xác thực token
router.use(verifyToken);

router.get("/group-joined", eventController.getEventsOfJoinedGroups);
// CRUD sự kiện
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);
router.post("/", eventController.createEvent);
router.put("/:id", eventController.updateEvent);
router.delete("/:id", eventController.deleteEvent);


// Thêm khách mời
router.post("/:id/guests", eventController.addGuest);

module.exports = router;
