const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");

let kasir, admin, staff, awal;
const q = async (sql, replacements) => (await sequelize.query(sql, { replacements }))[0];
const idMenu = async (nama) => (await q(`SELECT id FROM "Cuisines" WHERE name=:nama`, { nama }))[0].id;
const stok = async (nama) => Number((await q(`SELECT stok_saat_ini FROM bahan_baku WHERE nama_bahan=:nama`, { nama }))[0].stok_saat_ini);
const jumlahTransaksi = async () => Number((await q(`SELECT count(*) n FROM transaksi`))[0].n);

const pos = (body) => request(app).post("/pos/transaksi").set(auth(kasir)).send(body);
const kkm = async (jumlah = 1) => ({ id_menu: await idMenu("Kopi Kenangan Mantan (Signature)"), jumlah });

beforeAll(async () => {
  kasir = await tokenUntuk("andi@kosanmantan.id");
  admin = await tokenUntuk("admin@kosanmantan.id");
  staff = await tokenUntuk("budi@kosanmantan.id");
  awal = {
    maxId: (await q(`SELECT max(id_transaksi) m FROM transaksi`))[0].m,
    maxRiwayat: (await q(`SELECT max(id_riwayat_stok) m FROM riwayat_stok`))[0].m,
    bahan: await q(`SELECT id_bahan, stok_saat_ini FROM bahan_baku`),
  };
});

afterAll(async () => {
  await q(`DELETE FROM riwayat_stok WHERE id_riwayat_stok > :m`, { m: awal.maxRiwayat });
  await q(`DELETE FROM pembayaran WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`DELETE FROM detail_transaksi WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`DELETE FROM transaksi WHERE id_transaksi > :m`, { m: awal.maxId });
  await q(`SELECT setval(pg_get_serial_sequence('transaksi','id_transaksi'), :m)`, { m: awal.maxId });
  for (const b of awal.bahan) await q(`UPDATE bahan_baku SET stok_saat_ini=:s WHERE id_bahan=:id`, { s: b.stok_saat_ini, id: b.id_bahan });
  await q(`UPDATE "Cuisines" SET "isAvailable"=true`);
  await sequelize.close();
});

test("POS hanya untuk kasir", async () => {
  expect((await request(app).post("/pos/transaksi").send({})).status).toBe(401);
  for (const token of [admin, staff]) expect((await request(app).post("/pos/transaksi").set(auth(token)).send({})).status).toBe(403);
});

describe("POST /pos/transaksi (pesanan di kasir, langsung dibayar)", () => {
  test("bayar tunai: total + PBJT dihitung server, kembalian benar, status diproses", async () => {
    const res = await pos({ jenis_pesanan: "dine_in", items: [await kkm(2)], pembayaran: { metode: "tunai", nominal_bayar: 60000 } });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status_pesanan: "diproses",
      subtotal: 48000,
      pajak_pbjt: 4800,
      total: 52800,
      pembayaran: { metode_pembayaran: "tunai", nominal_bayar: 60000, kembalian: 7200 },
    });
    const [t] = await q(`SELECT coalesce(u."fullName",u.username) kasir FROM transaksi t JOIN karyawan k ON k.id_karyawan=t.id_karyawan JOIN "Users" u ON u.id=k.id_pengguna WHERE t.id_transaksi=:id`, { id: res.body.id_transaksi });
    expect(t.kasir).toBe("Andi Pratama");
    // Bentuk lengkap yang dipakai layar kasir dan struk.
    expect(Object.keys(res.body).sort()).toEqual(
      ["catatan", "id_transaksi", "items", "jenis_pesanan", "kasir", "no_transaksi", "pajak_pbjt", "pembayaran", "status_pesanan", "subtotal", "tanggal_waktu", "total"]
    );
    expect(res.body.no_transaksi).toBe(`TRX-${String(res.body.id_transaksi).padStart(4, "0")}`);
  });

  test("stok bahan berkurang sesuai resep × jumlah dan tercatat 'keluar'", async () => {
    const sebelum = { susu: await stok("Susu Segar"), kopi: await stok("Biji Kopi House Blend"), cup: await stok("Cup 16oz") };
    const res = await pos({ jenis_pesanan: "take_away", items: [await kkm(3)], pembayaran: { metode: "qris" } });
    expect(res.status).toBe(201);
    expect(await stok("Susu Segar")).toBe(sebelum.susu - 450);
    expect(await stok("Biji Kopi House Blend")).toBe(sebelum.kopi - 54);
    expect(await stok("Cup 16oz")).toBe(sebelum.cup - 3);
    const riwayat = await q(`SELECT jenis_perubahan FROM riwayat_stok WHERE id_transaksi=:id`, { id: res.body.id_transaksi });
    expect(riwayat).toHaveLength(5);
    expect(riwayat.every((r) => r.jenis_perubahan === "keluar")).toBe(true);
  });

  test("QRIS dan debit: nominal = total, tanpa kembalian", async () => {
    const res = await pos({ jenis_pesanan: "dine_in", items: [await kkm(1)], pembayaran: { metode: "debit", nominal_bayar: 999999 } });
    expect(res.body.pembayaran).toMatchObject({ metode_pembayaran: "debit", nominal_bayar: 26400, kembalian: 0 });
  });

  test("uang tunai kurang ditolak dan tidak ada yang tersimpan", async () => {
    const n = await jumlahTransaksi();
    const susu = await stok("Susu Segar");
    const res = await pos({ jenis_pesanan: "dine_in", items: [await kkm(2)], pembayaran: { metode: "tunai", nominal_bayar: 40000 } });
    expect([res.status, res.body.message]).toEqual([400, "Uang tunai kurang dari total"]);
    expect(await jumlahTransaksi()).toBe(n);
    expect(await stok("Susu Segar")).toBe(susu);
  });

  test.each([
    [{ metode: "transfer" }, "Metode pembayaran harus tunai, QRIS, atau debit"],
    [undefined, "Metode pembayaran harus tunai, QRIS, atau debit"],
    [{ metode: "tunai" }, "Nominal uang tunai wajib diisi"],
  ])("pembayaran tidak valid %p → 400", async (pembayaran, pesan) => {
    const res = await pos({ jenis_pesanan: "dine_in", items: [await kkm(1)], pembayaran });
    expect([res.status, res.body.message]).toEqual([400, pesan]);
  });

  test.each([
    [{ items: [] }, "Keranjang masih kosong"],
    [{ items: undefined }, "Keranjang masih kosong"],
    [{ jenis_pesanan: "antar" }, "Jenis pesanan harus Makan di Tempat atau Bawa Pulang"],
    [{ items: [{ id_menu: 1, jumlah: 0 }] }, "Jumlah setiap menu 1 sampai 20"],
    [{ items: [{ id_menu: 1, jumlah: 21 }] }, "Jumlah setiap menu 1 sampai 20"],
    [{ items: [{ id_menu: 1, jumlah: 1.5 }] }, "Jumlah setiap menu 1 sampai 20"],
    [{ items: [{ id_menu: 99999, jumlah: 1 }] }, "Menu tidak ditemukan"],
    [{ items: [{ id_menu: "abc", jumlah: 1 }] }, "Menu tidak ditemukan"],
  ])("pesanan tidak valid %p → 400", async (isi, pesan) => {
    const res = await pos({ jenis_pesanan: "dine_in", items: [{ id_menu: 1, jumlah: 1 }], pembayaran: { metode: "qris" }, ...isi });
    expect([res.status, res.body.message]).toEqual([400, pesan]);
  });

  test("harga dari frontend diabaikan, catatan tersimpan", async () => {
    const res = await pos({
      jenis_pesanan: "take_away",
      catatan: "  meja 4  ",
      items: [{ ...(await kkm(1)), harga_satuan: 1, price: 1, catatan_item: " less sugar " }],
      pembayaran: { metode: "qris" },
    });
    expect(res.body).toMatchObject({ subtotal: 24000, total: 26400, catatan: "meja 4", items: [{ harga_satuan: 24000, catatan_item: "less sugar" }] });
  });

  test("dua kasir membayar bersamaan saat stok hanya cukup untuk satu: satu berhasil, satu ditolak", async () => {
    const kasir2 = await tokenUntuk("citra@kosanmantan.id");
    const stokAwal = await stok("Churros Beku");
    await q(`UPDATE bahan_baku SET stok_saat_ini=5 WHERE nama_bahan='Churros Beku'`); // 1 porsi
    const isi = { jenis_pesanan: "dine_in", items: [{ id_menu: await idMenu("Churros"), jumlah: 1 }], pembayaran: { metode: "qris" } };
    const hasil = await Promise.all([kasir, kasir2].map((t) => request(app).post("/pos/transaksi").set(auth(t)).send(isi)));
    expect(hasil.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(hasil.find((r) => r.status === 400).body.message).toBe("Churros sedang habis");
    expect(await stok("Churros Beku")).toBe(0);
    await q(`UPDATE bahan_baku SET stok_saat_ini=:s WHERE nama_bahan='Churros Beku'`, { s: stokAwal });
    await q(`UPDATE "Cuisines" SET "isAvailable"=true`);
  });

  test("menu yang habis ditolak di POS", async () => {
    await q(`UPDATE "Cuisines" SET "isAvailable"=false WHERE name='Mariposa'`);
    const res = await pos({ jenis_pesanan: "dine_in", items: [{ id_menu: await idMenu("Mariposa"), jumlah: 1 }], pembayaran: { metode: "qris" } });
    await q(`UPDATE "Cuisines" SET "isAvailable"=true WHERE name='Mariposa'`);
    expect([res.status, res.body.message]).toEqual([400, "Mariposa sedang habis"]);
  });
});

describe("PATCH /pos/transaksi/:id/status", () => {
  test("diproses → siap diambil → selesai; mundur, melompat, dan status tak dikenal ditolak", async () => {
    const { id_transaksi: id } = (await pos({ jenis_pesanan: "take_away", items: [await kkm(1)], pembayaran: { metode: "qris" } })).body;
    const ubah = (status) => request(app).patch(`/pos/transaksi/${id}/status`).set(auth(kasir)).send({ status });
    const lompat = await ubah("selesai");
    expect([lompat.status, lompat.body.message]).toEqual([400, "Status diproses tidak dapat diubah menjadi selesai"]);
    expect((await ubah("siap_diambil")).body.status_pesanan).toBe("siap_diambil");
    expect((await ubah("selesai")).body.status_pesanan).toBe("selesai");
    const mundur = await ubah("diproses");
    expect([mundur.status, mundur.body.message]).toEqual([400, "Status selesai tidak dapat diubah menjadi diproses"]);
    for (const status of ["batal", "menunggu_pembayaran", undefined]) {
      const res = await ubah(status);
      expect([res.status, res.body.message]).toEqual([400, "Status tidak dikenal"]);
    }
  });

  test("transaksi yang tidak ada → 404", async () => {
    for (const id of [99999999, "abc"]) {
      const res = await request(app).patch(`/pos/transaksi/${id}/status`).set(auth(kasir)).send({ status: "selesai" });
      expect([res.status, res.body.message]).toEqual([404, "Transaksi tidak ditemukan"]);
    }
  });
});

describe("daftar transaksi dan struk", () => {
  test("GET /pos/transaksi: transaksi hari ini, terbaru dulu, bisa difilter status", async () => {
    const res = await request(app).get("/pos/transaksi").set(auth(kasir));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(3);
    expect(new Date(res.body[0].tanggal_waktu) >= new Date(res.body[1].tanggal_waktu)).toBe(true);
    const selesai = (await request(app).get("/pos/transaksi?status=selesai").set(auth(kasir))).body;
    expect(selesai.every((t) => t.status_pesanan === "selesai")).toBe(true);
  });

  test("struk berisi data lengkap; transaksi yang tidak ada → 404", async () => {
    const t = await pos({ jenis_pesanan: "dine_in", items: [await kkm(2)], pembayaran: { metode: "tunai", nominal_bayar: 100000 } });
    const res = await request(app).get(`/pos/transaksi/${t.body.id_transaksi}/struk`).set(auth(kasir));
    expect(res.body).toMatchObject({
      kafe: { nama: "Kosan Mantan Coffee" },
      no_transaksi: t.body.no_transaksi,
      kasir: "Andi Pratama",
      subtotal: 48000,
      pajak_pbjt: 4800,
      total: 52800,
      pembayaran: { metode_pembayaran: "tunai", nominal_bayar: 100000, kembalian: 47200 },
    });
    expect(res.body.items[0]).toMatchObject({ nama: "Kopi Kenangan Mantan (Signature)", jumlah: 2, harga_satuan: 24000, subtotal: 48000 });
    expect((await request(app).get("/pos/transaksi/99999999/struk").set(auth(kasir))).status).toBe(404);
  });
});
