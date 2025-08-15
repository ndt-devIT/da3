const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const nodemailer = require("nodemailer");
const crypto = require("crypto");
require("dotenv").config();

exports.register = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    // Kiểm tra email tồn tại
    const existing = await User.findOne({ where: { email } });
    if (existing)
      return res.status(400).json({ message: "Email đã được sử dụng" });

    // Tạo hash mật khẩu
    const hash = await bcrypt.hash(password, 10);

    // Tạo OTP 6 số
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpExpires = Date.now() + 5 * 60 * 1000; // hết hạn sau 5 phút

    // Lưu user với status = 0 (chưa kích hoạt)
    const user = await User.create({
      name,
      email,
      phone,
      password_hash: hash,
      role: "user",
      status: 0,
      otp_code: otp,
      otp_expires: otpExpires
    });

    // Gửi email OTP
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER, // Gmail của bạn
        pass: process.env.GMAIL_PASS  // App password
      }
    });

    await transporter.sendMail({
      from: `"Hệ thống điểm danh" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: "Mã OTP xác nhận tài khoản",
      text: `Mã OTP của bạn là: ${otp}. Mã này có hiệu lực trong 5 phút.`,
    });

    res.status(200).json({ message: "OTP đã gửi tới email, vui lòng xác nhận", email });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Lỗi đăng ký", error: err.message });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(404).json({ message: "Không tìm thấy tài khoản" });

    if (user.status === 1)
      return res.status(400).json({ message: "Tài khoản đã được kích hoạt" });

    if (user.otp_code !== otp)
      return res.status(400).json({ message: "OTP không đúng" });

    if (Date.now() > user.otp_expires)
      return res.status(400).json({ message: "OTP đã hết hạn" });

    // Xác nhận thành công → cập nhật trạng thái
    user.status = 1;
    user.otp_code = null;
    user.otp_expires = null;
    await user.save();

    res.status(200).json({ message: "Xác nhận OTP thành công, tài khoản đã kích hoạt" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Lỗi xác nhận OTP", error: err.message });
  }
};

// Đăng nhập
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Tìm user theo email
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(401).json({ message: "Email không tồn tại" });

    // So sánh mật khẩu
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ message: "Sai mật khẩu" });
    if (user.status !== true) {
      return res
        .status(403)
        .json({ message: "Tài khoản chưa được kích hoạt hoặc đã bị khóa" });
    }

    // Tạo JWT
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    res.json({
      message: "Đăng nhập thành công",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Lỗi đăng nhập", error: err.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(404).json({ message: "Email không tồn tại" });

    // Tạo OTP 6 số
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpExpires = Date.now() + 5 * 60 * 1000; // 5 phút

    // Lưu vào DB
    user.otp_code = otp;
    user.otp_expires = otpExpires;
    await user.save();

    // Gửi email OTP
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS
      }
    });

    await transporter.sendMail({
      from: `"Hệ thống điểm danh" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: "Mã OTP đặt lại mật khẩu",
      text: `Mã OTP đặt lại mật khẩu của bạn là: ${otp}. Mã này có hiệu lực trong 5 phút.`,
    });

    res.json({ message: "OTP đã được gửi tới email" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Lỗi quên mật khẩu", error: err.message });
  }
};
exports.verifyResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(404).json({ message: "Không tìm thấy tài khoản" });

    if (user.otp_code !== otp)
      return res.status(400).json({ message: "OTP không đúng" });

    if (Date.now() > user.otp_expires)
      return res.status(400).json({ message: "OTP đã hết hạn" });

    // Đánh dấu OTP hợp lệ (hoặc lưu flag cho phép đổi mật khẩu)
    res.json({ message: "OTP hợp lệ, bạn có thể đặt mật khẩu mới" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi xác thực OTP", error: err.message });
  }
};
exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(404).json({ message: "Không tìm thấy tài khoản" });

    if (user.otp_code !== otp)
      return res.status(400).json({ message: "OTP không đúng" });

    if (Date.now() > user.otp_expires)
      return res.status(400).json({ message: "OTP đã hết hạn" });

    // Mã hóa mật khẩu mới
    const hash = await bcrypt.hash(newPassword, 10);

    // Cập nhật mật khẩu + xóa OTP
    user.password_hash = hash;
    user.otp_code = null;
    user.otp_expires = null;
    await user.save();

    res.json({ message: "Đặt lại mật khẩu thành công" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi đặt lại mật khẩu", error: err.message });
  }
};


