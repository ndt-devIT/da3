'use strict';
module.exports = (sequelize, DataTypes) => {
  const GroupMember = sequelize.define('GroupMember', {
    user_id: {
      type: DataTypes.UUID,
      primaryKey: true,
    },
    group_id: {
      type: DataTypes.UUID,
      primaryKey: true,
    },
    role_in_group: {
      type: DataTypes.ENUM('owner', 'member'),
      allowNull: false,
    },
    status: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
    joined_at: DataTypes.DATE,
  }, {
    tableName: 'group_members',
    underscored: true,
    timestamps: false
  });

  return GroupMember;
};
