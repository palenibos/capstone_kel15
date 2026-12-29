const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");
const tanggalWib = require("../helpers/tanggalWib");

let admin, kasir;
const q = async (sql, replacements) => (await sequelize.query(sql, { replacements }))[0];
const TGL = `(tanggal_waktu AT TIME ZONE 'Asia/Jakarta')::date`;

beforeAll(async () => {
  admin = await tokenUntuk("admin@kosanmantan.id");
  kasir = await tokenUntuk("andi@kosanmantan.id");
});

afterAll(() => sequelize.close());

test("hanya admin yang boleh melihat dashboard", async () => {
  expect((await request(app).get("/dashboard").set(auth(kasir))).status).toBe(403);
});

test("format tanggal salah → 400", async () => {
  const res = await request(app).get("/dashboard?tanggal=23-11-2026").set(auth(admin));
  expect([res.status, res.body.message]).toEqual([400, "Format tanggal harus YYYY-MM-DD"]);
});

test("ringkasan satu hari dibanding hari sebelumnya, hanya berisi ringkasan", async () => {
  const kemarin = tanggalWib(-1);
  const res = await request(app).get(`/dashboard?tanggal=${kemarin}`).set(auth(admin));
  expect(res.status).toBe(200);
  const [[harap]] = [await q(`SELECT coalesce(sum(total),0)::int AS p, count(*)::int AS n FROM transaksi WHERE ${TGL} = :t`, { t: kemarin })];
  const [[sebelum]] = [await q(`SELECT coalesce(sum(total),0)::int AS p, count(*)::int AS n FROM transaksi WHERE ${TGL} = :t`, { t: tanggalWib(-2) })];
  expect(harap.n).toBeGreaterThan(0);
  expect(res.body.ringkasan.pendapatan).toMatchObject({ nilai: harap.p, kemarin: sebelum.p });
  expect(res.body.ringkasan.transaksi).toMatchObject({ nilai: harap.n, kemarin: sebelum.n });
  expect(res.body.ringkasan.rata_rata.nilai).toBe(Math.round(harap.p / harap.n));
  expect(res.body.ringkasan.pendapatan.persen).toBeCloseTo(((harap.p - sebelum.p) / sebelum.p) * 100, 1);
  // Presensi, pesanan customer, dan hasil model tidak ikut di sini; forecasting punya alamat sendiri.
  expect(Object.keys(res.body).sort()).toEqual(["menu_terlaris", "penjualan_7_hari", "ringkasan", "tanggal"]);
  expect(Object.keys(res.body.ringkasan).sort()).toEqual(["bahan_perlu_restok", "pendapatan", "rata_rata", "transaksi"]);
});

test("penjualan 7 hari terakhir dengan penanda akhir pekan", async () => {
  const t = tanggalWib(-1);
  const res = await request(app).get(`/dashboard?tanggal=${t}`).set(auth(admin));
  const tujuh = res.body.penjualan_7_hari;
  expect(tujuh).toHaveLength(7);
  expect(tujuh[6].tanggal).toBe(t);
  expect(tujuh[0].tanggal).toBe(tanggalWib(-7));
  for (const h of tujuh) {
    const hariKe = new Date(h.tanggal + "T00:00:00Z").getUTCDay();
    expect(h.akhir_pekan).toBe(hariKe === 0 || hariKe === 6);
  }
  expect(tujuh[6].pendapatan).toBe(res.body.ringkasan.pendapatan.nilai);
});

test("5 menu terlaris bulan berjalan, urut dari terbanyak", async () => {
  // Memakai kemarin (sudah lengkap) agar tes tidak bergantung jam: pagi tanggal 1 belum ada penjualan bulan ini.
  const t = tanggalWib(-1);
  const res = await request(app).get(`/dashboard?tanggal=${t}`).set(auth(admin));
  const m = res.body.menu_terlaris;
  const harap = await q(
    `SELECT c.name, sum(d.jumlah)::int AS terjual FROM detail_transaksi d
     JOIN transaksi t ON t.id_transaksi = d.id_transaksi JOIN "Cuisines" c ON c.id = d.id_menu
     WHERE ${TGL} BETWEEN :awal AND :t GROUP BY c.id ORDER BY terjual DESC, c.id LIMIT 5`,
    { awal: `${t.slice(0, 8)}01`, t }
  );
  expect(harap.length).toBeGreaterThan(0);
  expect(m.map((x) => [x.name, x.terjual])).toEqual(harap.map((h) => [h.name, h.terjual]));
  for (let i = 1; i < m.length; i++) expect(m[i - 1].terjual).toBeGreaterThanOrEqual(m[i].terjual);
  expect(m[0].pendapatan).toBeGreaterThan(0);
});

test("tanggal yang tidak ada di kalender → 400", async () => {
  const res = await request(app).get("/dashboard?tanggal=2026-02-30").set(auth(admin));
  expect([res.status, res.body.message]).toEqual([400, "Format tanggal harus YYYY-MM-DD"]);
});

test("jumlah bahan yang perlu direstok sama dengan notifikasi stok", async () => {
  const lihat = async () => {
    const [dash, notif] = await Promise.all([request(app).get("/dashboard").set(auth(admin)), request(app).get("/notifikasi/stok").set(auth(admin))]);
    expect(dash.body.ringkasan.bahan_perlu_restok).toBe(notif.body.length);
    return notif.body.length;
  };
  const awal = await q(`SELECT id_bahan, stok_saat_ini FROM bahan_baku`);
  expect(await lihat()).toBe(2);
  // Stok tepat di batas minimum ikut dihitung; bahan yang tidak dipakai lagi tidak.
  await q(`UPDATE bahan_baku SET stok_saat_ini = stok_minimum WHERE nama_bahan = 'Susu Segar'`);
  expect(await lihat()).toBe(3);
  await q(`UPDATE bahan_baku SET status_aktif = false WHERE nama_bahan = 'Susu Segar'`);
  expect(await lihat()).toBe(2);
  await q(`UPDATE bahan_baku SET stok_saat_ini = stok_minimum + 1, status_aktif = true`);
  expect(await lihat()).toBe(0);
  for (const b of awal) await q(`UPDATE bahan_baku SET stok_saat_ini=:s WHERE id_bahan=:id`, { s: b.stok_saat_ini, id: b.id_bahan });
});
