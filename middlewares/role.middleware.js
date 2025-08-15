// middlewares/role.middleware.js

module.exports = (allowedRoles = []) => {
  return (req, res, next) => {
    // Nếu chưa có middleware xác thực JWT chạy trước, thì user sẽ không có gắn trong req
    if (!req.user || !req.user.role) {
      return res.status(401).json({ message: "Chưa xác thực hoặc thiếu thông tin người dùng." });
    }

    // Nếu allowedRoles là chuỗi, chuyển thành mảng
    if (typeof allowedRoles === 'string') {
      allowedRoles = [allowedRoles];
    }

    // Kiểm tra role người dùng có nằm trong danh sách cho phép không
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Không có quyền truy cập." });
    }

    // Cho phép tiếp tục
    next();
  };
};
