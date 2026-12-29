"use strict";

// Kelompok inventory: bahan baku, resep tiap menu, dan riwayat keluar-masuk stok.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("bahan_baku", {
        id_bahan: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        nama_bahan: { type: Sequelize.STRING, allowNull: false },
        kategori_bahan: { type: Sequelize.STRING },
        satuan: { type: Sequelize.STRING, allowNull: false },
        stok_saat_ini: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        stok_minimum: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        status_aktif: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("resep", {
        id_resep: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_menu: { type: Sequelize.INTEGER, allowNull: false, references: { model: "Cuisines", key: "id" }, onDelete: "CASCADE" },
        id_bahan: { type: Sequelize.INTEGER, allowNull: false, references: { model: "bahan_baku", key: "id_bahan" }, onDelete: "CASCADE" },
        jumlah_pakai: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("riwayat_stok", {
        id_riwayat_stok: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_bahan: { type: Sequelize.INTEGER, allowNull: false, references: { model: "bahan_baku", key: "id_bahan" }, onDelete: "RESTRICT" },
        id_transaksi: { type: Sequelize.INTEGER, references: { model: "transaksi", key: "id_transaksi" }, onDelete: "SET NULL" },
        jenis_perubahan: { type: Sequelize.ENUM("masuk", "keluar", "opname"), allowNull: false },
        jumlah: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        stok_sebelum: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        stok_sesudah: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        waktu: { type: Sequelize.DATE, allowNull: false },
        keterangan: { type: Sequelize.STRING },
        id_pengguna: { type: Sequelize.INTEGER, references: { model: "Users", key: "id" }, onDelete: "SET NULL" },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const tabel of ["riwayat_stok", "resep", "bahan_baku"]) await queryInterface.dropTable(tabel, { transaction });
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_riwayat_stok_jenis_perubahan"', { transaction });
    });
  },
};
