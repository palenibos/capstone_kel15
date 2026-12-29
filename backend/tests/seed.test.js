const { sequelize } = require("../models");
afterAll(() => sequelize.close());
const hitung = async (sql) => Number((await sequelize.query(sql))[0][0].n);

test("jumlah data master", async () => {
  expect(await hitung(`SELECT count(*) n FROM karyawan`)).toBe(5);
  expect(await hitung(`SELECT count(*) n FROM bahan_baku`)).toBe(16);
  expect((await sequelize.query(`SELECT role, count(*)::int n FROM "Users" GROUP BY role ORDER BY role`))[0]).toEqual([
    { role: "admin", n: 1 }, { role: "kasir", n: 2 }, { role: "staff_operasional", n: 3 },
  ]);
  expect((await sequelize.query(`SELECT name FROM "Categories" ORDER BY id`))[0].map((c) => c.name)).toEqual(["Espresso Based", "Manual Brew", "Artisan Coffee & Non-Coffee", "Camilan"]);
  expect(await hitung(`SELECT count(*) n FROM "Cuisines" WHERE "isAvailable"`)).toBe(12);
  expect(await hitung(`SELECT count(*) n FROM riwayat_stok WHERE jenis_perubahan='masuk'`)).toBe(16);
});

test("dua bahan di bawah stok minimum, semua menu punya resep", async () => {
  expect(await hitung(`SELECT count(*) n FROM bahan_baku WHERE stok_saat_ini <= stok_minimum`)).toBe(2);
  expect(await hitung(`SELECT count(*) n FROM "Cuisines" c WHERE NOT EXISTS (SELECT 1 FROM resep r WHERE r.id_menu=c.id)`)).toBe(0);
});

test("transaksi 7 hari tersimpan dan konsisten di database", async () => {
  expect(await hitung(`SELECT count(*) n FROM transaksi`)).toBeGreaterThan(600);
  expect(await hitung(`SELECT count(*) n FROM transaksi t WHERE t.subtotal <> (SELECT sum(subtotal) FROM detail_transaksi d WHERE d.id_transaksi=t.id_transaksi)`)).toBe(0);
  expect(await hitung(`SELECT count(*) n FROM transaksi t WHERE NOT EXISTS (SELECT 1 FROM pembayaran p WHERE p.id_transaksi=t.id_transaksi)`)).toBe(0);
  expect(await hitung(`SELECT count(*) n FROM transaksi WHERE status_pesanan <> 'selesai' OR id_karyawan IS NULL`)).toBe(0);
});

test("transaksi baru setelah seed mendapat id berikutnya (sequence disetel)", async () => {
  const [[{ maks }]] = await sequelize.query(`SELECT max(id_transaksi) maks FROM transaksi`);
  expect(maks).toBeGreaterThan(0);
  const [[baru]] = await sequelize.query(
    `INSERT INTO transaksi(no_transaksi,tanggal_waktu,jenis_pesanan,status_pesanan,subtotal,pajak_pbjt,total,"createdAt","updatedAt")
     VALUES ('TRX-UJI',now(),'dine_in','selesai',0,0,0,now(),now()) RETURNING id_transaksi`
  );
  expect(baru.id_transaksi).toBe(maks + 1);
  await sequelize.query(`DELETE FROM transaksi WHERE no_transaksi='TRX-UJI'`);
});

test("menu yang pernah terjual tidak bisa dihapus (riwayat penjualan terlindungi)", async () => {
  await expect(sequelize.query(`DELETE FROM "Cuisines" WHERE name='Kopi Kenangan Mantan (Signature)'`)).rejects.toThrow();
});
