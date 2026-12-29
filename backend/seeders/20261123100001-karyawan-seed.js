"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const [rows] = await queryInterface.sequelize.query(`SELECT id, email FROM "Users"`);
    const id = Object.fromEntries(rows.map((r) => [r.email, r.id]));
    const sekarang = new Date();
    await queryInterface.bulkInsert(
      "karyawan",
      require("../data/karyawan.json").map((k) => ({ id_pengguna: id[k.email], jabatan: k.jabatan, createdAt: sekarang, updatedAt: sekarang }))
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("karyawan", null, {});
  },
};
