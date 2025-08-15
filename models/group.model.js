'use strict';
module.exports = (sequelize, DataTypes) => {
  const Group = sequelize.define('Group', {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    join_code: {
      type: DataTypes.STRING(25),
      allowNull: false,
    },
    description: DataTypes.TEXT,
    created_by: {
      type: DataTypes.UUID,
      allowNull: false,
    },
    
    created_at: DataTypes.DATE,
  }, {
    tableName: 'groups',
    underscored: true,
    timestamps: false
  });

  Group.associate = function(models) {
    Group.belongsTo(models.User, { foreignKey: 'created_by' });
    Group.hasMany(models.Event, { foreignKey: 'group_id' });
  
    Group.belongsToMany(models.User, {
      through: models.GroupMember,
      foreignKey: 'group_id',
      otherKey: 'user_id',
      as: 'members'
    });
  };

  return Group;
};
