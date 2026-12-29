const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");

let kasir, awal;
const q = async (sql, replacements) => (await sequelize.query(sql, { replacements }))[0];
const idMenu = async (nama) => (await q(`SELECT id FROM "Cuisines" WHERE name=:nama`, { nama }))[0].id;
const setStok = (nama, nilai) => q(`UPDATE bahan_baku SET stok_saat_ini=:nilai WHERE nama_bahan=:nama`, { nama, nilai });
const kirim = (items) => request(app).post("/pos/transaksi").set(auth(kasir)).send({ jenis_pesanan: "dine_in", items, pembayaran: { metode: "qris" } });
const pesan = async (items) => kirim(await Promise.all(items.map(async ([n, j]) => ({ id_menu: await idMenu(n), jumlah: j }))));

beforeAll(async () => {
  kasir = await tokenUntuk("andi@kosanmantan.id");
  awal = {
    maxId: (await q(`SELECT max(id_transaksi) m FROM transaksi`))[0].m,
    maxRiwayat: (await q(`SELECT max(id_riwayat_stok) m FROM riwayat_stok`))[0].m,
    bahan: await q(`SELECT id_bahan, stok_saat_ini FROM bahan_baku`),
  };
});

afterEach(async () => {
  for (const b of awal.bahan) await q(`UPDATE bahan_baku SET stok_saat_ini=:s WHERE id_bahan=:id`, { s: b.stok_saat_ini, id: b.id_bahan });
});

afterAll(async () => {
  await q(`DELETE FROM riwayat_stok WHERE id_riwayat_stok > :m`, { m: awal.maxRiwayat });
  await q(`DELETE FROM pembayaran WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`DELETE FROM detail_transaksi WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`DELETE FROM transaksi WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`SELECT setval(pg_get_serial_sequence('transaksi','id_transaksi'), :m)`, { m: awal.maxId });
  await q(`UPDATE "Cuisines" SET "isAvailable"=true`);
  await sequelize.close();
});

// Churros memakai 5 pcs per porsi: 17 pcs = 3 porsi, 5 pcs = 1 porsi.
test("GET /menu menyertakan sisa porsi berdasarkan stok bahan", async () => {
  await setStok("Churros Beku", 17);
  const menu = (await request(app).get("/menu").set(auth(kasir))).body;
  expect(menu.find((m) => m.name === "Churros").sisa_porsi).toBe(3);
  expect(menu.find((m) => m.name === "Tahu Aci").sisa_porsi).toBe(50);
});

test("pesanan melebihi sisa porsi ditolak; tepat sisa porsi diterima", async () => {
  await setStok("Churros Beku", 17);
  const lebih = await pesan([["Churros", 5]]);
  expect([lebih.status, lebih.body.message]).toEqual([400, "Churros hanya tersisa 3 porsi"]);
  expect((await pesan([["Churros", 3]])).status).toBe(201);
});

test("bahan yang dipakai beberapa menu dijumlahkan", async () => {
  await setStok("Cup 16oz", 3);
  const gabung = await pesan([["Kopi Kenangan Mantan (Signature)", 2], ["Americano / Long Black", 2]]);
  expect([gabung.status, gabung.body.message]).toEqual([400, "Stok Cup 16oz tidak cukup untuk seluruh pesanan ini"]);
  expect((await pesan([["Kopi Kenangan Mantan (Signature)", 2]])).status).toBe(201);
});

test("menu yang sama di dua baris (catatan berbeda) dihitung bersama", async () => {
  await setStok("Churros Beku", 17);
  const res = await kirim([
    { id_menu: await idMenu("Churros"), jumlah: 2, catatan_item: "hangat" },
    { id_menu: await idMenu("Churros"), jumlah: 2 },
  ]);
  expect([res.status, res.body.message]).toEqual([400, "Churros hanya tersisa 3 porsi"]);
});
