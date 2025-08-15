const express = require("express");
const router = express.Router();
const userController = require("../controllers/user.controller");
const { verifyToken } = require("../middlewares/auth.middleware");
const checkRole = require("../middlewares/role.middleware");

// Áp dụng verifyToken cho toàn bộ route
router.use(verifyToken);
// GET - Lấy tất cả người dùng (chỉ admin)
router.get("/", checkRole(["admin"]), userController.getAllUsers);
// GET - Lấy người dùng theo ID (admin hoặc chính họ)
router.get("/:id", userController.getUserById);
// POST - Tạo người dùng (chỉ admin)
router.post("/", checkRole(["admin"]), userController.createUser);
router.post("/:id/reset-password", userController.resetPassword);
// PUT - Cập nhật người dùng (admin hoặc chính họ)
router.put("/:id", userController.updateUser);
// DELETE - Xoá người dùng (chỉ admin)
router.delete("/:id", checkRole(["admin"]), userController.deleteUser);

module.exports = router;
