const { app, request, tokenUntuk, auth } = require("./helpers");
const { sequelize } = require("../models");
afterAll(() => sequelize.close());

let token;
beforeAll(async () => {
  token = {
    admin: await tokenUntuk("admin@kosanmantan.id"),
    kasir: await tokenUntuk("andi@kosanmantan.id"),
    staff_operasional: await tokenUntuk("budi@kosanmantan.id"),
  };
});

// Fitur yang dikeluarkan dari ruang lingkup: alamatnya benar-benar tidak ada, bukan sekadar ditolak karena role.
test.each([
  ["post", "/register"],
  ["post", "/pesanan"], ["get", "/pesanan/saya"], ["get", "/pesanan/TRX-0001"],
  ["get", "/poin/saya"], ["get", "/poin/reward"], ["post", "/poin/reward/1/tukar"], ["get", "/poin/voucher"],
  ["get", "/reward"], ["post", "/reward"], ["get", "/reward/penukaran"], ["put", "/reward/1"],
  ["post", "/presensi/masuk"], ["post", "/presensi/pulang"], ["get", "/presensi/saya"], ["get", "/presensi/rekap"], ["get", "/presensi/jadwal"],
  ["get", "/pengaturan/absen"], ["put", "/pengaturan/absen"],
  ["get", "/event"], ["post", "/event"], ["put", "/event/1"], ["delete", "/event/1"],
  ["post", "/pos/voucher/cek"], ["post", "/pos/voucher/tiket"], ["get", "/pos/pesanan-masuk"], ["post", "/pos/transaksi/1/bayar"],
  ["get", "/menu/terlaris"], ["get", "/menu/1"], ["post", "/add-food"], ["put", "/menu/1"], ["delete", "/menu/1"],
  ["get", "/categories"], ["get", "/Category"], ["get", "/category/1"],
])("%s %s sudah tidak ada untuk semua role", async (metode, alamat) => {
  for (const t of Object.values(token)) expect((await request(app)[metode](alamat).set(auth(t)).send({})).status).toBe(404);
});

test("semua API selain login wajib login", async () => {
  for (const alamat of ["/menu", "/me", "/users", "/riwayat-role", "/stok", "/bahan-baku", "/notifikasi/stok", "/pos/transaksi", "/dashboard", "/forecasting", "/laporan"]) {
    expect([alamat, (await request(app).get(alamat)).status]).toEqual([alamat, 401]);
  }
});

// role yang boleh → 200; role lain → 403
test.each([
  ["/menu", ["admin", "kasir", "staff_operasional"]],
  ["/pos/transaksi", ["kasir"]],
  ["/stok", ["staff_operasional"]],
  ["/stok/laporan/saya", ["staff_operasional"]],
  ["/users", ["admin"]], ["/riwayat-role", ["admin"]],
  ["/bahan-baku", ["admin"]], ["/notifikasi/stok", ["admin"]],
  ["/dashboard", ["admin"]], ["/forecasting", ["admin"]], ["/laporan", ["admin"]],
])("%s untuk %p", async (alamat, boleh) => {
  for (const [role, t] of Object.entries(token)) {
    expect([role, (await request(app).get(alamat).set(auth(t))).status]).toEqual([role, boleh.includes(role) ? 200 : 403]);
  }
});
