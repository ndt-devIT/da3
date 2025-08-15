// controllers/attendance.controller.js
const { Attendance, Event, GroupMember, User  } = require('../models');

// Hằng số cho bán kính giới hạn và phương thức điểm danh
const ATTENDANCE_LIMIT_RADIUS = 500; // meters
const ATTENDANCE_METHOD_GPS = 'gps';
const ATTENDANCE_METHOD_QR_GPS = 'qr_gps';
const ATTENDANCE_METHOD_QR_FACEID = 'qr_faceid';
const ATTENDANCE_METHOD_QR_NFC = 'qr_nfc';

// Hàm tính khoảng cách giữa hai điểm dựa trên vĩ độ và kinh độ (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371e3; // Earth's radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in meters
  return d;
};

// Hàm điểm danh chung
exports.markAttendance = async (req, res) => {
  try {
    const { event_id, method } = req.body;
    const user_id = req.user.id;

    // Kiểm tra sự kiện tồn tại và đã hết hạn chưa
    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({ message: 'Không tìm thấy sự kiện' });
    }
    if (new Date(event.datetime) < new Date()) {
      return res.status(400).json({ message: 'Sự kiện đã kết thúc' });
    }

    // Kiểm tra người dùng đã điểm danh chưa
    const existingAttendance = await Attendance.findOne({
      where: { user_id, event_id },
    });
    if (existingAttendance) {
      return res.status(409).json({ message: 'Bạn đã điểm danh cho sự kiện này rồi' });
    }

    // Lưu điểm danh
    const attendance = await Attendance.create({
      user_id,
      event_id,
      method,
    });

    res.status(201).json({
      message: 'Điểm danh thành công',
      attendance,
    });
  } catch (error) {
    console.error('Attendance error:', error);
    res.status(500).json({ message: 'Lỗi máy chủ nội bộ' });
  }
};

// GET /api/attendances/:event_id/users
exports.getAttendanceUsers = async (req, res) => {
  try {
    const { event_id } = req.params;

    // Kiểm tra sự kiện có tồn tại
    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    }

    // Lấy danh sách user đã điểm danh
    const attendees = await Attendance.findAll({
      where: { event_id },
      include: [
        {
          model: User,
          attributes: { exclude: ["password_hash"] }, // ẩn password_hash
        },
      ],
      order: [["timestamp", "ASC"]],
    });

    // Format dữ liệu trả về
    const users = attendees.map(a => ({
      ...a.User.toJSON(),
      timestamp: a.timestamp,
      method: a.method,
    }));

    res.status(200).json({
      event_id,
      total: users.length,
      users,
    });
  } catch (error) {
    console.error("Get attendance users error:", error);
    res.status(500).json({ message: "Lỗi máy chủ nội bộ" });
  }
};



// Hàm điểm danh bằng GPS
exports.markAttendanceByGPS = async (req, res) => {
  try {
    const { event_id, latitude, longitude } = req.body;
    const user_id = req.user.id;

    if (!latitude || !longitude) {
      return res.status(400).json({ message: 'Thiếu thông tin tọa độ' });
    }

    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({ message: 'Không tìm thấy sự kiện' });
    }

    const now = new Date();

    // Nếu sự kiện chưa diễn ra
    if (now < new Date(event.datetime)) {
      return res.status(400).json({ message: 'Sự kiện chưa bắt đầu' });
    }

    // Nếu có end_date thì kiểm tra, nếu không thì fallback về datetime
    const eventEnd = event.end_date ? new Date(event.end_date) : new Date(event.datetime);
    if (now > eventEnd) {
      return res.status(400).json({ message: 'Sự kiện đã kết thúc' });
    }

    const existingAttendance = await Attendance.findOne({
      where: { user_id, event_id },
    });
    if (existingAttendance) {
      return res.status(409).json({ message: 'Bạn đã điểm danh cho sự kiện này rồi' });
    }

    const distance = calculateDistance(
      event.latitude,
      event.longitude,
      latitude,
      longitude
    );

    if (distance > ATTENDANCE_LIMIT_RADIUS) {
      return res.status(400).json({
        message: `Bạn không ở gần sự kiện (vượt quá ${ATTENDANCE_LIMIT_RADIUS}m)`,
      });
    }

    const attendance = await Attendance.create({
      user_id,
      event_id,
      method: ATTENDANCE_METHOD_GPS,
    });

    res.status(201).json({
      message: 'Điểm danh thành công',
      attendance,
    });
  } catch (error) {
    console.error('Attendance by GPS error:', error);
    res.status(500).json({ message: 'Lỗi điểm danh GPS' });
  }
};


// POST /api/attendances/nfc
exports.markAttendanceByNFC = async (req, res) => {
  try {
    // Lấy event_id từ body request và user_id từ dữ liệu NFC (thay vì từ phiên đăng nhập)
    // Giả định rằng client gửi cả event_id và userId từ thẻ NFC
    const { event_id, nfc_user_id } = req.body;
    console.log(event_id);
    console.log(nfc_user_id);

    // 💡 Bước 1: Kiểm tra xem user_id từ NFC có tồn tại không
    if (!nfc_user_id) {
      return res.status(400).json({ message: 'Không tìm thấy mã NFC người dùng.' });
    }

    // 💡 Bước 2: Kiểm tra sự kiện
    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({ message: 'Không tìm thấy sự kiện.' });
    }

    // 💡 Bước 3: Xác thực người dùng và sự kiện
    // Ở đây, bạn có thể thêm logic để kiểm tra xem nfc_user_id có hợp lệ
    // và có được phép điểm danh cho event_id này không (ví dụ: là thành viên của nhóm sự kiện)
    const user = await User.findByPk(nfc_user_id);
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng hợp lệ từ mã NFC.' });
    }

    // 💡 Bước 4: Kiểm tra xem người dùng đã điểm danh chưa
    const existingAttendance = await Attendance.findOne({
      where: {
        user_id: nfc_user_id,
        event_id: event_id,
      },
    });

    if (existingAttendance) {
      return res.status(409).json({ message: 'Người dùng này đã điểm danh cho sự kiện rồi.' });
    }

    // 💡 Bước 5: Tạo bản ghi điểm danh
    const attendance = await Attendance.create({
      user_id: nfc_user_id,
      event_id,
      method: 'nfc',
    });

    res.status(201).json({
      message: 'Điểm danh thành công.',
      attendance,
    });
  } catch (error) {
    console.error('Attendance by NFC error:', error);
    res.status(500).json({ message: 'Lỗi điểm danh NFC từ server!' });
  }
};

// POST /api/attendances/face
exports.markAttendanceByFace = async (req, res) => {
  try {
    const { event_id, face_match } = req.body;
    const user_id = req.user.id;

    const event = await Event.findByPk(event_id);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    // face_match: boolean đã được client xử lý (gửi true nếu khớp khuôn mặt)
    if (!face_match) {
      return res.status(400).json({ message: 'Không khớp khuôn mặt' });
    }

    const attendance = await Attendance.create({
      user_id,
      event_id,
      method: 'face',
    });

    res.status(201).json(attendance);
  } catch (error) {
    console.error('Attendance by Face error:', error);
    res.status(500).json({ message: 'Lỗi điểm danh khuôn mặt' });
  }
};

exports.getAttendanceCount = async (req, res) => {
  try {
    const { event_id } = req.params;

    // Kiểm tra sự kiện có tồn tại không
    const event = await Event.findByPk(event_id);
    if (!event) {
      return res.status(404).json({ message: 'Không tìm thấy sự kiện' });
    }

    // Lấy danh sách điểm danh và bao gồm thông tin người dùng
    const attendanceList = await Attendance.findAll({
      where: { event_id },
      include: [{ model: User }],
    });

    res.status(200).json({
      event_id: event_id,
      attendees: attendanceList,
    });
  } catch (error) {
    console.error('Get attendance list error:', error);
    res.status(500).json({ message: 'Lỗi máy chủ nội bộ' });
  }
};



