'use strict';
module.exports = (sequelize, DataTypes) => {
  const Event = sequelize.define(
    "Event",
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      group_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      datetime: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      end_date: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      name_address: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      latitude: {
        type: DataTypes.DOUBLE,
        allowNull: false,
      },
      longitude: {
        type: DataTypes.DOUBLE,
        allowNull: false,
      },
      created_by: {
        type: DataTypes.UUID,
      },
      created_at: DataTypes.DATE,
    },
    {
      tableName: "events",
      underscored: true,
      timestamps: false,
    }
  );

  Event.associate = function(models) {
    Event.belongsTo(models.Group, { foreignKey: 'group_id' });
    Event.belongsTo(models.User, { foreignKey: 'created_by' });
    Event.belongsToMany(models.User, {
      through: models.EventGuest,
      foreignKey: 'event_id',
      otherKey: 'user_id',
      as: 'guests'
    });
  };

  return Event;
};
