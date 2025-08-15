const { Event, Group, User, EventGuest, GroupMember, Attendance } = require("../models");
const { v4: uuidv4 } = require("uuid");

// Lấy danh sách sự kiện (có thể lọc theo group_id)
exports.getAllEvents = async (req, res) => {
  try {
    const events = await Event.findAll({
      include: [
        { model: Group, attributes: ["id", "name"] },
        {
          model: User,
          as: "guests",
          attributes: ["id", "name", "email"],
          through: { attributes: ["status", "joined_at"] },
        },
      ],
    });

    if (events.length === 0) {
    }

    res.json(events);
  } catch (err) {
    console.error("Lỗi getAllEvents:", err);
    res.status(500).json({ message: "Lỗi khi lấy danh sách sự kiện", error: err.message });
  }
};

exports.getEventsOfJoinedGroups = async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Lấy group_id của các nhóm mà user đã tham gia (status = true)
    const joinedGroups = await GroupMember.findAll({
      where: {
        user_id: userId,
        status: true,
      },
      attributes: ['group_id'],
    });

    const groupIds = joinedGroups.map(g => g.group_id);

    if (groupIds.length === 0) {
      return res.json([]); // Không có nhóm => không có sự kiện
    }

    // 2. Lấy tất cả event thuộc các group_id đó
    const events = await Event.findAll({
      where: {
        group_id: groupIds,
      },
      include: [
        {
          model: require('../models').Group,
          attributes: ['id', 'name'],
        },
        {
          model: require('../models').User,
          as: 'guests',
          attributes: ['id', 'name', 'email'],
          through: { attributes: ['status', 'joined_at'] },
        },
      ],
    });

    res.json(events);
  } catch (err) {
    console.error("Lỗi getEventsOfJoinedGroups:", err);
    res.status(500).json({ message: "Lỗi khi lấy sự kiện từ nhóm đã tham gia", error: err.message });
  }
};

// Lấy chi tiết sự kiện theo ID
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: "guests",
          attributes: ["id", "name", "email"],
          through: { attributes: ["status", "joined_at"] },
        },
      ],
      include: [
        {
          model: Group,
          attributes: ["id", "name", "description", "join_code"],
        },
      ],
    });

    if (!event) return res.status(404).json({ message: "Không tìm thấy sự kiện" });
    res.json(event);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy sự kiện", error: err.message });
  }
};

// Tạo sự kiện mới
exports.createEvent = async (req, res) => {
  try {
    const {
      group_id,
      name,
      datetime,
      end_date, // Đã thêm trường end_date
      latitude,
      longitude,
      name_address,
    } = req.body;

    const created_by = req.user.id;

    // Kiểm tra toạ độ
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({ message: "Toạ độ không hợp lệ" });
    }

    const event = await Event.create({
      id: uuidv4(),
      group_id,
      name,
      datetime,
      end_date, // Đã thêm end_date vào đối tượng tạo
      latitude: lat,
      longitude: lng,
      name_address: name_address || "",
      created_by,
      created_at: new Date(),
    });

    res.status(201).json({ message: "Tạo sự kiện thành công", event });
  } catch (err) {
    console.error("Lỗi tạo sự kiện:", err);
    res.status(500).json({ message: "Lỗi khi tạo sự kiện", error: err.message });
  }
};

// Cập nhật sự kiện
exports.updateEvent = async (req, res) => {
  try {
    const {
      name,
      datetime,
      end_date, // Đã thêm trường end_date
      latitude,
      longitude,
      group_id,
      name_address,
    } = req.body;

    const event = await Event.findByPk(req.params.id);
    if (!event) return res.status(404).json({ message: "Sự kiện không tồn tại" });

    if (event.created_by !== req.user.id && req.user.role !== "admin")
      return res.status(403).json({ message: "Không có quyền chỉnh sửa sự kiện này" });

    // Cập nhật thông tin
    event.name = name || event.name;
    event.datetime = datetime || event.datetime;
    event.end_date = end_date || event.end_date; // Đã thêm cập nhật end_date
    event.latitude = latitude || event.latitude;
    event.longitude = longitude || event.longitude;
    event.group_id = group_id || event.group_id;
    event.name_address = name_address || event.name_address;

    await event.save();
    res.json({ message: "Cập nhật sự kiện thành công", event });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi cập nhật sự kiện", error: err.message });
  }
};


// Xoá sự kiện
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findByPk(req.params.id, {
      include: [{ model: Group, as: "Group" }],
    });

    if (!event) return res.status(404).json({ message: "Sự kiện không tồn tại" });

    const isCreator = event.created_by === req.user.id;
    const isAdmin = req.user.role === "admin";
    const isGroupOwner = event.Group?.created_by === req.user.id;

    if (!isCreator && !isAdmin && !isGroupOwner) {
      return res.status(403).json({ message: "Không có quyền xoá sự kiện này" });
    }

    // Xoá toàn bộ điểm danh của sự kiện
    await Attendance.destroy({
      where: { event_id: event.id }
    });

    // Nếu muốn xoá toàn bộ sự kiện của nhóm
    // await Event.destroy({ where: { group_id: event.group_id } });

    // Xoá sự kiện
    await event.destroy();

    res.json({ message: "Đã xoá sự kiện và toàn bộ dữ liệu điểm danh" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi xoá sự kiện", error: err.message });
  }
};



// Thêm khách mời vào sự kiện
exports.addGuest = async (req, res) => {
  try {
    const { user_id, status } = req.body;
    const event_id = req.params.id;

    const existing = await EventGuest.findOne({ where: { user_id, event_id } });
    if (existing) return res.status(400).json({ message: "Người dùng đã được mời" });

    await EventGuest.create({
      event_id,
      user_id,
      status,
      joined_at: new Date(),
    });

    res.json({ message: "Đã thêm khách mời vào sự kiện" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi thêm khách mời", error: err.message });
  }
};
