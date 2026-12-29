"use strict";

// Kelompok POS: menu beserta kategorinya, transaksi, rincian, dan pembayaran.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("Categories", {
        id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("Cuisines", {
        id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        name: { type: Sequelize.STRING, allowNull: false },
        description: { type: Sequelize.STRING, allowNull: false },
        price: { type: Sequelize.INTEGER, allowNull: false },
        imgUrl: { type: Sequelize.STRING, allowNull: false },
        isAvailable: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        categoryId: { type: Sequelize.INTEGER, allowNull: false, references: { model: "Categories", key: "id" } },
        authorId: { type: Sequelize.INTEGER, references: { model: "Users", key: "id" } },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("transaksi", {
        id_transaksi: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        no_transaksi: { type: Sequelize.STRING, allowNull: false, unique: true },
        id_karyawan: { type: Sequelize.INTEGER, references: { model: "karyawan", key: "id_karyawan" }, onDelete: "SET NULL" },
        tanggal_waktu: { type: Sequelize.DATE, allowNull: false },
        jenis_pesanan: { type: Sequelize.ENUM("dine_in", "take_away"), allowNull: false },
        // Transaksi baru tersimpan setelah dibayar, jadi semua status di sini sudah lunas.
        status_pesanan: { type: Sequelize.ENUM("diproses", "siap_diambil", "selesai"), allowNull: false },
        subtotal: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        pajak_pbjt: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        total: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        catatan: { type: Sequelize.TEXT },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("detail_transaksi", {
        id_detail: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_transaksi: { type: Sequelize.INTEGER, allowNull: false, references: { model: "transaksi", key: "id_transaksi" }, onDelete: "CASCADE" },
        id_menu: { type: Sequelize.INTEGER, allowNull: false, references: { model: "Cuisines", key: "id" }, onDelete: "RESTRICT" },
        jumlah: { type: Sequelize.INTEGER, allowNull: false },
        harga_satuan: { type: Sequelize.INTEGER, allowNull: false },
        subtotal: { type: Sequelize.INTEGER, allowNull: false },
        catatan_item: { type: Sequelize.STRING },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("pembayaran", {
        id_pembayaran: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_transaksi: { type: Sequelize.INTEGER, allowNull: false, unique: true, references: { model: "transaksi", key: "id_transaksi" }, onDelete: "CASCADE" },
        metode_pembayaran: { type: Sequelize.ENUM("tunai", "qris", "debit"), allowNull: false },
        nominal_bayar: { type: Sequelize.INTEGER, allowNull: false },
        kembalian: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        status_pembayaran: { type: Sequelize.STRING, allowNull: false, defaultValue: "lunas" },
        waktu_bayar: { type: Sequelize.DATE, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const tabel of ["pembayaran", "detail_transaksi", "transaksi", "Cuisines", "Categories"]) {
        await queryInterface.dropTable(tabel, { transaction });
      }
      for (const tipe of ["enum_transaksi_jenis_pesanan", "enum_transaksi_status_pesanan", "enum_pembayaran_metode_pembayaran"]) {
        await queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${tipe}"`, { transaction });
      }
    });
  },
};
