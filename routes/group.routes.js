const express = require("express");
const router = express.Router();
const groupController = require("../controllers/group.controller");
const { verifyToken } = require("../middlewares/auth.middleware");

// Áp dụng xác thực
router.use(verifyToken);

// JOIN NHÓM: phải đặt lên TRƯỚC `/:id`
router.get("/join", groupController.handleJoinByLink);
// route
router.get("/:id/join-code", groupController.getJoinCode);


// CRUD nhóm
router.get("/", groupController.getAllGroups);
router.get("/:id", groupController.getGroupById);
router.post("/", groupController.createGroup);
router.put("/:id", groupController.updateGroup);
router.delete("/:id", groupController.deleteGroup);

// Duyệt và thêm thành viên
router.put("/:id/members/approve", groupController.approveMember);
router.post("/:id/members", groupController.addMember);
router.post("/:id/unmembers", groupController.unMember);

module.exports = router;
