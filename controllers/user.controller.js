const bcrypt = require("bcrypt");
const { User } = require("../models");
const { Op } = require("sequelize");
const crypto = require("crypto");
// Lấy danh sách người dùng
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({ attributes: { exclude: ["password_hash"] } });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy danh sách người dùng", error: err.message });
  }
};

// Lấy thông tin người dùng theo ID
exports.getUserById = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ["password_hash"] },
    });

    if (!user) return res.status(404).json({ message: "Không tìm thấy người dùng" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy thông tin người dùng", error: err.message });
  }
};

// Tạo người dùng mới (dành cho admin)
exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ where: { email } });
    if (existing) return res.status(400).json({ message: "Email đã tồn tại" });

    const hash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      password_hash: hash,
      role,
    });

    res.status(201).json({ message: "Tạo người dùng thành công", user: newUser });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi tạo người dùng", error: err.message });
  }
};

// Cập nhật thông tin người dùng
exports.updateUser = async (req, res) => {
  try {
    const { name, email, role, phone } = req.body;
    const user = await User.findByPk(req.params.id);

    if (!user) return res.status(404).json({ message: "Người dùng không tồn tại" });

    user.name = name || user.name;
    user.email = email || user.email;
    user.role = role || user.role;
    user.phone = phone || user.phone;

    await user.save();

    res.json({ message: "Cập nhật thành công", user });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi cập nhật người dùng", error: err.message });
  }
};


// Xoá người dùng
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);

    if (!user) return res.status(404).json({ message: "Người dùng không tồn tại" });

    await user.destroy();
    res.json({ message: "Xóa người dùng thành công" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi xóa người dùng", error: err.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: "Người dùng không tồn tại" });

    const newPassword = crypto.randomBytes(4).toString("hex");
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    user.password_hash = hashedPassword; // ✅ đúng trường
    await user.save();

    // TODO: Gửi email
    res.json({ message: "Đã reset mật khẩu", newPassword });
  } catch (err) {
    res.status(500).json({ message: "Lỗi reset mật khẩu", error: err.message });
  }
};

