const { sequelize, Transaksi, DetailTransaksi, User } = require("../models");
afterAll(() => sequelize.close());

const TABEL = [
  "Users", "karyawan", "riwayat_role",
  "Categories", "Cuisines", "transaksi", "detail_transaksi", "pembayaran",
  "bahan_baku", "resep", "riwayat_stok",
  "prediksi_menu", "hasil_forecasting", "forecast_bahan", "evaluasi_model",
];
const ALAT = ["SequelizeMeta", "SequelizeData"]; // catatan migrasi dan seeder, bukan tabel aplikasi

test("database berisi tepat 15 tabel", async () => {
  const [rows] = await sequelize.query(`SELECT table_name AS nama FROM information_schema.tables WHERE table_schema='public'`);
  expect(rows.map((r) => r.nama).filter((n) => !ALAT.includes(n)).sort()).toEqual([...TABEL].sort());
});

test("setiap model punya tabel dan kolomnya sama dengan di database", async () => {
  const model = Object.values(sequelize.models);
  expect(model.map((m) => m.getTableName()).sort()).toEqual([...TABEL].sort());
  for (const m of model) {
    const kolom = Object.keys(await sequelize.getQueryInterface().describeTable(m.getTableName()));
    expect([m.name, Object.keys(m.rawAttributes).sort()]).toEqual([m.name, kolom.sort()]);
  }
});

test("tidak ada kolom fitur yang dikeluarkan", async () => {
  const [rows] = await sequelize.query(`SELECT table_name || '.' || column_name AS kolom FROM information_schema.columns WHERE table_schema='public'`);
  const kolom = rows.map((r) => r.kolom);
  for (const k of ["transaksi.id_pelanggan", "transaksi.id_penukaran", "transaksi.sumber_pesanan", "transaksi.potongan_voucher", "hasil_forecasting.id_event", "karyawan.jam_masuk_jadwal"]) {
    expect(kolom).not.toContain(k);
  }
});

test("status_pesanan hanya menerima status transaksi yang sudah dibayar", async () => {
  const sisip = (id, status) => sequelize.query(
    // id eksplisit agar tidak memakai nomor sequence (tes seed memeriksa sequence)
    `INSERT INTO transaksi(id_transaksi,no_transaksi,tanggal_waktu,jenis_pesanan,status_pesanan,subtotal,pajak_pbjt,total,"createdAt","updatedAt")
     VALUES (${id},'X-${status}',now(),'dine_in','${status}',0,0,0,now(),now())`
  );
  await sisip(-1, "siap_diambil");
  await sequelize.query(`DELETE FROM transaksi WHERE no_transaksi='X-siap_diambil'`);
  for (const status of ["menunggu_pembayaran", "batal", "dibayar"]) await expect(sisip(-2, status)).rejects.toThrow();
});

test("asosiasi model terpasang", () => {
  expect(Transaksi.associations.detail.target).toBe(DetailTransaksi);
  expect(Object.keys(User.associations)).toContain("Karyawan");
});

test("Cuisines.authorId boleh NULL dan hanya punya satu FK", async () => {
  const [[kolom]] = await sequelize.query(
    `SELECT is_nullable FROM information_schema.columns WHERE table_name='Cuisines' AND column_name='authorId'`
  );
  expect(kolom.is_nullable).toBe("YES");
  const [[fk]] = await sequelize.query(
    `SELECT count(*)::int AS n FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage k ON k.constraint_name = tc.constraint_name
     WHERE tc.table_name='Cuisines' AND tc.constraint_type='FOREIGN KEY' AND k.column_name='authorId'`
  );
  expect(fk.n).toBe(1);
});

test("setiap kolom id yang merujuk tabel lain punya FK", async () => {
  const [rows] = await sequelize.query(
    `SELECT conrelid::regclass::text AS tabel, confrelid::regclass::text AS tujuan FROM pg_constraint
     WHERE contype='f' AND connamespace='public'::regnamespace ORDER BY 1, 2`
  );
  const polos = (t) => t.replace(/"/g, "");
  expect(rows.map((r) => `${polos(r.tabel)}>${polos(r.tujuan)}`).sort()).toEqual([
    "Cuisines>Categories", "Cuisines>Users",
    "detail_transaksi>Cuisines", "detail_transaksi>transaksi",
    "forecast_bahan>bahan_baku", "forecast_bahan>hasil_forecasting",
    "karyawan>Users",
    "pembayaran>transaksi",
    "prediksi_menu>Cuisines",
    "resep>Cuisines", "resep>bahan_baku",
    "riwayat_role>Users", "riwayat_role>Users",
    "riwayat_stok>Users", "riwayat_stok>bahan_baku", "riwayat_stok>transaksi",
    "transaksi>karyawan",
  ].sort());
});
