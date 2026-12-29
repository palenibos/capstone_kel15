const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");
const tanggalWib = require("../helpers/tanggalWib");

let admin, kasir;
const q = async (sql, replacements) => (await sequelize.query(sql, { replacements }))[0];
const lihat = async () => {
  const res = await request(app).get("/forecasting").set(auth(admin));
  expect(res.status).toBe(200);
  return res.body;
};
const kosongkan = () => q(`DELETE FROM hasil_forecasting; DELETE FROM prediksi_menu; DELETE FROM evaluasi_model`); // forecast_bahan ikut terhapus

// Satu hasil model: forecasting dari hari ke-`dari` sampai ke-`sampai` dihitung dari hari ini.
async function isi({ dari, sampai, dibuat = "2026-12-04T17:30:00Z", transaksi = 120, porsi = 100, mulaiPrediksi = 0 }) {
  const awal = tanggalWib(0);
  await q(`INSERT INTO prediksi_menu(id_menu, periode_mulai, periode_selesai, perkiraan_porsi, dibuat_pada, "createdAt", "updatedAt")
           SELECT id, :a, :b, :porsi + id, :dibuat, now(), now() FROM "Cuisines"`, { a: tanggalWib(mulaiPrediksi), b: tanggalWib(mulaiPrediksi + 6), dibuat, porsi });
  await q(`INSERT INTO hasil_forecasting(tanggal_prediksi, perkiraan_transaksi, perkiraan_pendapatan, dibuat_pada, "createdAt", "updatedAt")
           SELECT g::date, :transaksi, 4000000, :dibuat, now(), now()
           FROM generate_series(:awal::date + :dari, :awal::date + :sampai, '1 day') g`, { awal, dari, sampai, dibuat, transaksi });
  await q(`INSERT INTO forecast_bahan(id_forecast, id_bahan, perkiraan_kebutuhan, "createdAt", "updatedAt")
           SELECT f.id_forecast, b.id_bahan, CASE WHEN b.nama_bahan = 'Sirup Hazelnut' THEN 100.25 ELSE 100 END, now(), now()
           FROM hasil_forecasting f CROSS JOIN bahan_baku b WHERE b.nama_bahan IN ('Susu Segar','Sirup Hazelnut') AND f.dibuat_pada = :dibuat`, { dibuat });
}

beforeAll(async () => {
  admin = await tokenUntuk("admin@kosanmantan.id");
  kasir = await tokenUntuk("andi@kosanmantan.id");
});
beforeEach(kosongkan);
afterAll(async () => {
  await kosongkan();
  await sequelize.close();
});

test("hanya admin yang boleh melihat forecasting", async () => {
  expect((await request(app).get("/forecasting").set(auth(kasir))).status).toBe(403);
});

test("sebelum model pernah dijalankan: semua bagian kosong", async () => {
  expect(await lihat()).toEqual({
    forecasting: [],
    prediksi_menu: { diperbarui: null, pembanding: null, items: [] },
    kebutuhan_bahan: [],
    evaluasi_model: { diperbarui: null, items: [] },
  });
});

test("hasil model ditampilkan 30 hari mulai hari ini, kebutuhan bahan 7 hari", async () => {
  await isi({ dari: -1, sampai: 30 });
  const isian = await lihat();
  expect(isian.prediksi_menu.items).toHaveLength(5);
  expect(isian.prediksi_menu.items[0]).toMatchObject({ id_menu: 12, name: "Churros", perkiraan_porsi: 112, periode_mulai: tanggalWib(0), periode_selesai: tanggalWib(6) });
  expect(new Date(isian.prediksi_menu.diperbarui).toISOString()).toBe("2026-12-04T17:30:00.000Z");
  // Baris kemarin dan hari ke-31 dibuang.
  expect(isian.forecasting).toHaveLength(30);
  expect(isian.forecasting[0]).toEqual({ tanggal: tanggalWib(0), perkiraan_transaksi: 120, perkiraan_pendapatan: 4000000 });
  expect(isian.forecasting.at(-1).tanggal).toBe(tanggalWib(29));
  // 7 hari × 100,25 ml = 701,75 -> dibulatkan ke atas menjadi 702 (tidak menampilkan pecahan pcs/gram)
  expect(isian.kebutuhan_bahan.find((b) => b.nama_bahan === "Sirup Hazelnut")).toMatchObject({ satuan: "ml", kebutuhan: 702, stok_saat_ini: 400, status: "restok" });
  expect(isian.kebutuhan_bahan.find((b) => b.nama_bahan === "Susu Segar")).toMatchObject({ kebutuhan: 700, status: "cukup" });
});

test("hanya hasil model terakhir yang dipakai", async () => {
  await isi({ dari: 0, sampai: 29, dibuat: "2026-12-03T17:30:00Z", transaksi: 50, porsi: 10 });
  await isi({ dari: 0, sampai: 29, dibuat: "2026-12-04T17:30:00Z", transaksi: 120, porsi: 100 });
  const isian = await lihat();
  expect(isian.forecasting).toHaveLength(30);
  expect(new Set(isian.forecasting.map((f) => f.perkiraan_transaksi))).toEqual(new Set([120]));
  expect(isian.prediksi_menu.items[0].perkiraan_porsi).toBe(112);
  expect(isian.kebutuhan_bahan.find((b) => b.nama_bahan === "Susu Segar").kebutuhan).toBe(700);
});

test("hasil model lama: hari yang sudah lewat tidak ditampilkan", async () => {
  await isi({ dari: -40, sampai: -11, mulaiPrediksi: -40 });
  const { forecasting, kebutuhan_bahan, prediksi_menu } = await lihat();
  expect([forecasting, kebutuhan_bahan, prediksi_menu.items]).toEqual([[], [], []]);
});

test("prediksi menu tampil sampai hari terakhir periodenya", async () => {
  await isi({ dari: -6, sampai: 23, mulaiPrediksi: -6 });
  expect((await lihat()).prediksi_menu.items).toHaveLength(5);
});

// Porsi terjual sebuah menu dari hari ke-`dari` sampai ke-`sampai` dihitung dari hari ini (WIB), dijumlahkan di sini.
async function terjual(id_menu, dari, sampai) {
  const rows = await q(`SELECT t.tanggal_waktu, d.jumlah FROM detail_transaksi d JOIN transaksi t USING (id_transaksi) WHERE d.id_menu = :id_menu`, { id_menu });
  const wib = (w) => new Date(new Date(w).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  return rows.filter((r) => wib(r.tanggal_waktu) >= tanggalWib(dari) && wib(r.tanggal_waktu) <= tanggalWib(sampai)).reduce((s, r) => s + r.jumlah, 0);
}

test("prediksi menu dibandingkan dengan penjualan 7 hari sebelum periodenya (hari ini tidak ikut)", async () => {
  await isi({ dari: 0, sampai: 29 });
  const { pembanding, items } = (await lihat()).prediksi_menu;
  expect(pembanding).toEqual({ mulai: tanggalWib(-7), selesai: tanggalWib(-1) });
  for (const m of items) {
    const lalu = await terjual(m.id_menu, -7, -1);
    expect(lalu).toBeGreaterThan(0);
    expect(m.porsi_lalu).toBe(lalu);
    expect(m.persen).toBeCloseTo(((m.perkiraan_porsi - lalu) / lalu) * 100, 0);
  }
});

test("data penjualan berhenti sebelum hari ini: pembanding memakai 7 hari terakhir yang ada datanya", async () => {
  await isi({ dari: 0, sampai: 29 });
  await q(`UPDATE transaksi SET tanggal_waktu = tanggal_waktu - interval '4 days'`);
  try {
    const { pembanding, items } = (await lihat()).prediksi_menu;
    // Hari terakhir yang ada transaksinya kini 4 hari lalu (dulu hari ini) atau 5 hari lalu (bila hari ini belum ada transaksi).
    expect([tanggalWib(-4), tanggalWib(-5)]).toContain(pembanding.selesai);
    const akhir = pembanding.selesai === tanggalWib(-4) ? -4 : -5;
    expect(pembanding.mulai).toBe(tanggalWib(akhir - 6));
    expect(items[0].porsi_lalu).toBe(await terjual(items[0].id_menu, akhir - 6, akhir));
  } finally {
    await q(`UPDATE transaksi SET tanggal_waktu = tanggal_waktu + interval '4 days'`);
  }
});

test("menu yang belum pernah terjual: porsi lalu 0, tanpa persen", async () => {
  await q(`INSERT INTO "Cuisines"(id, name, description, price, "imgUrl", "isAvailable", "categoryId", "createdAt", "updatedAt")
           SELECT 999, 'Menu Baru', description, price, "imgUrl", true, "categoryId", now(), now() FROM "Cuisines" WHERE id = 1`);
  try {
    await isi({ dari: 0, sampai: 29 });
    expect((await lihat()).prediksi_menu.items[0]).toMatchObject({ name: "Menu Baru", porsi_lalu: 0, persen: null });
  } finally {
    await q(`DELETE FROM prediksi_menu; DELETE FROM "Cuisines" WHERE id = 999`);
  }
});

test("evaluasi model terbaru (MAE, RMSE, MAPE, MAPE pembanding)", async () => {
  const sisip = (waktu, model, mae, mape, pembanding = null) =>
    q(`INSERT INTO evaluasi_model(model, algoritma, mae, rmse, mape, mape_pembanding, jumlah_latih, jumlah_uji, data_mulai, data_selesai, dibuat_pada, "createdAt", "updatedAt")
       VALUES (:model, 'Random Forest', :mae, :mae * 1.3, :mape, :pembanding, 72, 18, '2026-09-01', '2026-11-30', :waktu, now(), now())`, { waktu, model, mae, mape, pembanding });
  await sisip("2026-12-01T16:30:00Z", "forecast_transaksi", 99, 50, 60);
  await sisip("2026-12-02T16:30:00Z", "prediksi_menu", 2.5, null, null);
  await sisip("2026-12-02T16:30:00Z", "forecast_transaksi", 9.25, 7.4, 14.33);
  const { evaluasi_model } = await lihat();
  expect(new Date(evaluasi_model.diperbarui).toISOString()).toBe("2026-12-02T16:30:00.000Z");
  expect(evaluasi_model.items).toEqual([
    { model: "prediksi_menu", algoritma: "Random Forest", mae: 2.5, rmse: 3.25, mape: null, mape_pembanding: null, jumlah_latih: 72, jumlah_uji: 18, data_mulai: "2026-09-01", data_selesai: "2026-11-30" },
    { model: "forecast_transaksi", algoritma: "Random Forest", mae: 9.25, rmse: 12.03, mape: 7.4, mape_pembanding: 14.33, jumlah_latih: 72, jumlah_uji: 18, data_mulai: "2026-09-01", data_selesai: "2026-11-30" },
  ]);
});
