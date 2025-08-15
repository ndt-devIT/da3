'use strict';
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('group_members', {
      user_id: {
        type: Sequelize.UUID,
        primaryKey: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      group_id: {
        type: Sequelize.UUID,
        primaryKey: true,
        references: { model: 'groups', key: 'id' },
        onDelete: 'CASCADE',
      },
      role_in_group: {
        type: Sequelize.ENUM('owner', 'member'),
        allowNull: false,
      },
      joined_at: {
        type: Sequelize.DATE,
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('group_members');
  },
};
