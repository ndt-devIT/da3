const { Group, User, GroupMember, Event } = require("../models");
const { v4: uuidv4 } = require("uuid");
const jwt = require("jsonwebtoken");

// Lấy danh sách nhóm (tùy chọn lọc theo created_by)
exports.getAllGroups = async (req, res) => {
  try {
    const groups = await Group.findAll({
      include: [
        { model: User, attributes: ["id", "name", "email"], as: "User" },
        {
          model: User,
          as: "members",
          through: { attributes: ["role_in_group", "joined_at", "status"] },
          attributes: ["id", "name", "email"],
        },
      ],
    });
    res.json(groups);
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi lấy danh sách nhóm", error: error.message });
  }
};

// Lấy thông tin 1 nhóm theo ID
exports.getGroupById = async (req, res) => {
  try {
    const group = await Group.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: "members",
          through: { attributes: ["role_in_group", "joined_at", "status"] },
          attributes: ["id", "name", "email"],
        },
      ],
    });

    if (!group) return res.status(404).json({ message: "Nhóm không tồn tại" });
    res.json(group);
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi lấy nhóm", error: error.message });
  }
};

function generateJoinCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let code = '';
  for (let i = 0; i < 9; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
    if ((i + 1) % 3 === 0 && i !== 8) code += '-';
  }
  return code;
}

// Tạo nhóm mới
exports.createGroup = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Không xác định được người dùng" });
    }

    const { name, description } = req.body;
    const userId = req.user.id;

    // Tạo mã nhóm duy nhất
    let join_code, retry = 0;
    do {
      join_code = generateJoinCode();
      const existing = await Group.findOne({ where: { join_code } });
      if (!existing) break;
      retry++;
    } while (retry < 5);

    if (retry === 5) {
      return res.status(500).json({ message: "Không thể tạo mã nhóm duy nhất, thử lại" });
    }

    // Tạo nhóm
    const group = await Group.create({
      id: uuidv4(),
      name,
      description,
      created_by: userId,
      created_at: new Date(),
      join_code,
    });

    // Thêm người tạo làm owner
    await GroupMember.create({
      group_id: group.id,
      user_id: userId,
      role_in_group: "owner",
      joined_at: new Date(),
      status: true,
    });

    res.status(201).json({ message: "Tạo nhóm thành công", group });
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi tạo nhóm", error: error.message });
  }
};

// Cập nhật nhóm
exports.updateGroup = async (req, res) => {
  try {
    const { name, description } = req.body;
    const group = await Group.findByPk(req.params.id);

    if (!group) return res.status(404).json({ message: "Nhóm không tồn tại" });

    // Chỉ người tạo mới được sửa
    if (group.created_by !== req.user.id && req.user.role !== "admin")
      return res.status(403).json({ message: "Không có quyền sửa nhóm này" });

    group.name = name || group.name;
    group.description = description || group.description;
    await group.save();

    res.json({ message: "Cập nhật nhóm thành công", group });
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi cập nhật nhóm", error: error.message });
  }
};

// Xoá nhóm
exports.deleteGroup = async (req, res) => {
  try {
    const group = await Group.findByPk(req.params.id);

    if (!group) {
      return res.status(404).json({ message: "Nhóm không tồn tại" });
    }

    // ✅ Người tạo hoặc admin mới được xoá
    const isCreator = group.created_by === req.user.id;
    const isAdmin = req.user.role === "admin";

    if (!isCreator && !isAdmin) {
      return res.status(403).json({ message: "Chỉ người tạo nhóm hoặc admin mới được xoá nhóm này" });
    }

    const groupId = group.id;

    // 🔹 Xoá toàn bộ điểm danh của tất cả sự kiện thuộc nhóm
    const events = await Event.findAll({ where: { group_id: groupId } });
    for (const event of events) {
      await Attendance.destroy({ where: { event_id: event.id } });
    }

    // 🔹 Xoá toàn bộ sự kiện của nhóm
    await Event.destroy({ where: { group_id: groupId } });

    // 🔹 Xoá toàn bộ thành viên nhóm
    await GroupMember.destroy({ where: { group_id: groupId } });

    // 🔹 Cuối cùng xoá nhóm
    await group.destroy();

    res.json({ message: "Đã xoá nhóm và toàn bộ dữ liệu liên quan" });
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi xoá nhóm", error: error.message });
  }
};


// Thêm thành viên vào nhóm
exports.addMember = async (req, res) => {
  try {
    const { user_id, email, phone, role_in_group } = req.body;
    const groupId = req.params.id;

    const group = await Group.findByPk(groupId);
    if (!group) return res.status(404).json({ message: "Nhóm không tồn tại" });

    if (group.created_by !== req.user.id && req.user.role !== "admin")
      return res.status(403).json({ message: "Không có quyền thêm thành viên" });

    // Tìm user
    let user = null;
    if (user_id) {
      user = await User.findByPk(user_id);
    } else if (email) {
      user = await User.findOne({ where: { email } });
    } else if (phone) {
      user = await User.findOne({ where: { phone } });
    }

    if (!user) return res.status(404).json({ message: "Không tìm thấy người dùng" });

    // Kiểm tra đã là thành viên chưa
    const existing = await GroupMember.findOne({
      where: { group_id: groupId, user_id: user.id },
    });
    if (existing) return res.status(400).json({ message: "Người dùng đã trong nhóm" });

    // Thêm thành viên
    await GroupMember.create({
      group_id: groupId,
      user_id: user.id,
      role_in_group,
      status: true,
      joined_at: new Date(),
    });

    res.json({ message: "Đã thêm thành viên vào nhóm" });
  } catch (error) {
    res.status(500).json({ message: "Lỗi khi thêm thành viên", error: error.message });
  }
};

// Tham gia nhóm
exports.handleJoinByLink = async (req, res) => {
  try {
    const joinCode = req.query.code;

    if (!joinCode) {
      return res.status(400).json({ message: "Thiếu mã nhóm" });
    }

    const group = await Group.findOne({ where: { join_code: joinCode } });
    if (!group) {
      return res.status(404).json({ message: "Mã nhóm không tồn tại" });
    }

    // Kiểm tra token
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "Bạn cần đăng nhập để tham gia nhóm" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
    }

    const userId = decoded.id;
    if (!userId) {
      return res.status(400).json({ message: "Không xác định được người dùng từ token" });
    }

    const existing = await GroupMember.findOne({
      where: { group_id: group.id, user_id: userId },
    });

    if (existing) {
      return res.status(200).json({ message: "Bạn đã là thành viên của nhóm này" });
    }

    await GroupMember.create({
      group_id: group.id,
      user_id: userId,
      role_in_group: "member",
      joined_at: new Date(),
      status: false,
    });

    return res.json({ message: "Bạn đã tham gia nhóm thành công" });
  } catch (error) {
    console.error("Lỗi khi tham gia nhóm:", error);
    return res.status(500).json({ message: "Lỗi khi tham gia nhóm", error: error.message });
  }
};

// join_code
exports.getJoinCode = async (req, res) => {
  try {
    const groupId = req.params.id;

    const group = await Group.findByPk(groupId, {
      attributes: ['id', 'name', 'join_code'],
    });

    if (!group) {
      return res.status(404).json({ message: "Nhóm không tồn tại" });
    }

    res.json({ join_code: group.join_code });
  } catch (error) {
    console.error("Lỗi khi lấy join_code:", error);
    res.status(500).json({ message: "Lỗi server", error: error.message });
  }
};

// Duyệt thành viên
exports.approveMember = async (req, res) => {
  try {
    const { user_id } = req.body;
    const groupId = req.params.id;

    const group = await Group.findByPk(groupId);
    if (!group) return res.status(404).json({ message: "Nhóm không tồn tại" });

    if (group.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Không có quyền duyệt thành viên" });
    }

    const member = await GroupMember.findOne({
      where: { group_id: groupId, user_id }
    });

    if (!member) return res.status(404).json({ message: "Không tìm thấy thành viên" });

    member.status = true;
    await member.save();

    res.json({ message: "Đã duyệt thành viên" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi duyệt thành viên", error: err.message });
  }
};

// Duyệt thành viên
exports.unMember = async (req, res) => {
  try {
    const { user_id } = req.body;
    const groupId = req.params.id;

    const group = await Group.findByPk(groupId);
    if (!group) return res.status(404).json({ message: "Nhóm không tồn tại" });

    if (group.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Không có quyền mời thành viên ra khỏi nhóm!" });
    }

    const member = await GroupMember.findOne({
      where: { group_id: groupId, user_id }
    });

    if (!member) return res.status(404).json({ message: "Không tìm thấy thành viên" });

    await member.destroy();

    res.json({ message: "Đã mời thành viên ra khỏi nhóm" });
  } catch (err) {
    res.status(500).json({ message: "Lỗi duyệt thành viên", error: err.message });
  }
};

