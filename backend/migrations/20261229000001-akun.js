"use strict";

// Kelompok akun: pengguna, data karyawan, dan catatan perubahan role.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("Users", {
        id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        username: { type: Sequelize.STRING, allowNull: false, unique: true },
        fullName: { type: Sequelize.STRING },
        email: { type: Sequelize.STRING, allowNull: false, unique: true },
        password: { type: Sequelize.STRING, allowNull: false },
        role: { type: Sequelize.STRING, allowNull: false },
        isActive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        phoneNumber: { type: Sequelize.STRING },
        address: { type: Sequelize.STRING },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("karyawan", {
        id_karyawan: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_pengguna: { type: Sequelize.INTEGER, allowNull: false, unique: true, references: { model: "Users", key: "id" }, onDelete: "CASCADE" },
        jabatan: { type: Sequelize.STRING },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("riwayat_role", {
        id_riwayat_role: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_pengguna: { type: Sequelize.INTEGER, allowNull: false, references: { model: "Users", key: "id" }, onDelete: "CASCADE" },
        role_lama: { type: Sequelize.STRING, allowNull: false },
        role_baru: { type: Sequelize.STRING, allowNull: false },
        diubah_oleh: { type: Sequelize.INTEGER, references: { model: "Users", key: "id" }, onDelete: "SET NULL" },
        waktu: { type: Sequelize.DATE, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const tabel of ["riwayat_role", "karyawan", "Users"]) await queryInterface.dropTable(tabel, { transaction });
    });
  },
};
