"use strict";

// Kelompok forecasting: hasil model analitik (folder analytics/) dan evaluasinya. Setiap kali model dijalankan,
// barisnya ditandai dengan dibuat_pada yang sama.
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("prediksi_menu", {
        id_prediksi: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_menu: { type: Sequelize.INTEGER, allowNull: false, references: { model: "Cuisines", key: "id" }, onDelete: "CASCADE" },
        periode_mulai: { type: Sequelize.DATEONLY, allowNull: false },
        periode_selesai: { type: Sequelize.DATEONLY, allowNull: false },
        perkiraan_porsi: { type: Sequelize.INTEGER, allowNull: false },
        dibuat_pada: { type: Sequelize.DATE, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("hasil_forecasting", {
        id_forecast: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        tanggal_prediksi: { type: Sequelize.DATEONLY, allowNull: false },
        perkiraan_transaksi: { type: Sequelize.INTEGER, allowNull: false },
        perkiraan_pendapatan: { type: Sequelize.INTEGER, allowNull: false },
        dibuat_pada: { type: Sequelize.DATE, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.createTable("forecast_bahan", {
        id_forecast_bahan: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        id_forecast: { type: Sequelize.INTEGER, allowNull: false, references: { model: "hasil_forecasting", key: "id_forecast" }, onDelete: "CASCADE" },
        id_bahan: { type: Sequelize.INTEGER, allowNull: false, references: { model: "bahan_baku", key: "id_bahan" }, onDelete: "CASCADE" },
        perkiraan_kebutuhan: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      // MAE, RMSE, dan MAPE pada 20% data terakhir; mape_pembanding = tebakan rata-rata sederhana (baseline).
      await queryInterface.createTable("evaluasi_model", {
        id_evaluasi: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
        model: { type: Sequelize.STRING(30), allowNull: false },
        algoritma: { type: Sequelize.STRING(60), allowNull: false },
        mae: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
        rmse: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
        mape: { type: Sequelize.DECIMAL(7, 2) },
        mape_pembanding: { type: Sequelize.DECIMAL(7, 2) },
        jumlah_latih: { type: Sequelize.INTEGER, allowNull: false },
        jumlah_uji: { type: Sequelize.INTEGER, allowNull: false },
        data_mulai: { type: Sequelize.DATEONLY, allowNull: false },
        data_selesai: { type: Sequelize.DATEONLY, allowNull: false },
        dibuat_pada: { type: Sequelize.DATE, allowNull: false },
        createdAt: { type: Sequelize.DATE, allowNull: false },
        updatedAt: { type: Sequelize.DATE, allowNull: false },
      }, { transaction });
      await queryInterface.addConstraint("evaluasi_model", {
        type: "check",
        fields: ["model"],
        name: "evaluasi_model_jenis",
        where: { model: ["prediksi_menu", "forecast_transaksi", "forecast_pendapatan"] },
        transaction,
      });
      await queryInterface.addIndex("evaluasi_model", ["dibuat_pada"], { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const tabel of ["evaluasi_model", "forecast_bahan", "hasil_forecasting", "prediksi_menu"]) {
        await queryInterface.dropTable(tabel, { transaction });
      }
    });
  },
};
