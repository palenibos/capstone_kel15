"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Transaksi extends Model {
    static associate(models) {
      Transaksi.belongsTo(models.Karyawan, { foreignKey: "id_karyawan" });
      Transaksi.hasMany(models.DetailTransaksi, { foreignKey: "id_transaksi", as: "detail" });
      Transaksi.hasOne(models.Pembayaran, { foreignKey: "id_transaksi" });
      Transaksi.hasMany(models.RiwayatStok, { foreignKey: "id_transaksi" });
    }
  }
  Transaksi.init(
    {
      id_transaksi: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      no_transaksi: { type: DataTypes.STRING, allowNull: false, unique: true },
      id_karyawan: { type: DataTypes.INTEGER },
      tanggal_waktu: { type: DataTypes.DATE, allowNull: false },
      jenis_pesanan: { type: DataTypes.ENUM("dine_in", "take_away"), allowNull: false },
      status_pesanan: { type: DataTypes.ENUM("diproses", "siap_diambil", "selesai"), allowNull: false },
      subtotal: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      pajak_pbjt: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      total: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      catatan: { type: DataTypes.TEXT },
    },
    { sequelize, modelName: "Transaksi", tableName: "transaksi" }
  );
  return Transaksi;
};
