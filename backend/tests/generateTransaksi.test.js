const generateTransaksi = require("../helpers/generateTransaksi");
const menu = [
  { id: 1, name: "Kopi Kenangan Mantan (Signature)", price: 24000 }, { id: 2, name: "Americano / Long Black", price: 20000 },
  { id: 3, name: "Tahu Aci", price: 18000 },
];
// 2026-11-23 15:00 WIB = 08:00 UTC
const dasar = { hari: 14, acuan: new Date("2026-11-23T08:00:00Z"), menu, kasirIds: [1, 2], seed: 20261123 };
const jamWib = (d) => (d.getUTCHours() + 7) % 24;
const tglWib = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);

test("hasil identik untuk masukan yang sama", () => {
  expect(generateTransaksi(dasar)).toEqual(generateTransaksi(dasar));
});

test("angka setiap transaksi konsisten", () => {
  const { transaksi, detail, pembayaran } = generateTransaksi(dasar);
  for (const t of transaksi) {
    const d = detail.filter((x) => x.id_transaksi === t.id_transaksi);
    expect(d.length).toBeGreaterThanOrEqual(1);
    expect(d.length).toBeLessThanOrEqual(4);
    expect(t.subtotal).toBe(d.reduce((s, x) => s + x.subtotal, 0));
    expect(t.pajak_pbjt).toBe(Math.round(0.1 * t.subtotal));
    expect(t.total).toBe(t.subtotal + t.pajak_pbjt);
    const p = pembayaran.filter((x) => x.id_transaksi === t.id_transaksi);
    expect(p).toHaveLength(1);
    expect(p[0].nominal_bayar - p[0].kembalian).toBe(t.total);
    if (p[0].metode_pembayaran === "tunai") expect(p[0].nominal_bayar % 5000).toBe(0);
    expect(t.status_pesanan).toBe("selesai");
    expect([1, 2]).toContain(t.id_karyawan);
  }
});

test("jumlah per hari 100-150 (hingga ×1,25 akhir pekan dan ×1,15 gajian: maks 216), jam 08-22 WIB, no urut", () => {
  const { transaksi } = generateTransaksi(dasar);
  const lalu = transaksi.filter((t) => tglWib(t.tanggal_waktu) < "2026-11-23");
  const perHari = {};
  for (const t of lalu) perHari[tglWib(t.tanggal_waktu)] = (perHari[tglWib(t.tanggal_waktu)] || 0) + 1;
  expect(Object.keys(perHari)).toHaveLength(13);
  for (const n of Object.values(perHari)) { expect(n).toBeGreaterThanOrEqual(100); expect(n).toBeLessThanOrEqual(216); }
  for (const t of transaksi) { expect(jamWib(t.tanggal_waktu)).toBeGreaterThanOrEqual(8); expect(jamWib(t.tanggal_waktu)).toBeLessThan(22); }
  expect(transaksi[0].no_transaksi).toBe("TRX-0001");
  expect(transaksi.map((t) => t.id_transaksi)).toEqual(transaksi.map((_, i) => i + 1));
});

test("hari ini: tidak ada transaksi setelah acuan", () => {
  const { transaksi } = generateTransaksi(dasar);
  expect(transaksi.some((t) => tglWib(t.tanggal_waktu) === "2026-11-23")).toBe(true);
  expect(transaksi.every((t) => t.tanggal_waktu <= dasar.acuan)).toBe(true);
});

test("dijalankan 06.00 WIB (kafe belum buka): hari ini belum ada transaksi", () => {
  const { transaksi } = generateTransaksi({ ...dasar, acuan: new Date("2026-11-22T23:00:00Z") });
  expect(tglWib(transaksi.at(-1).tanggal_waktu)).toBe("2026-11-22");
});

test("dijalankan 23.30 WIB: tidak ada transaksi pada/setelah 22.00", () => {
  const { transaksi } = generateTransaksi({ ...dasar, acuan: new Date("2026-11-23T16:30:00Z") });
  expect(transaksi.every((t) => jamWib(t.tanggal_waktu) < 22)).toBe(true);
});

test("masa gajian (tanggal 25-27 dan 1-3) lebih ramai: minimal 115 transaksi", () => {
  // 21 Nov - 4 Des 2026 mencakup 25-27 Nov dan 1-3 Des
  const { transaksi } = generateTransaksi({ ...dasar, acuan: new Date("2026-12-04T15:30:00Z") });
  const perHari = {};
  for (const t of transaksi) perHari[tglWib(t.tanggal_waktu)] = (perHari[tglWib(t.tanggal_waktu)] || 0) + 1;
  const gajian = ["2026-11-25", "2026-11-26", "2026-11-27", "2026-12-01", "2026-12-02", "2026-12-03"];
  for (const t of gajian) expect(perHari[t]).toBeGreaterThanOrEqual(115);
  expect(generateTransaksi.TANGGAL_GAJIAN).toEqual(new Set([25, 26, 27, 1, 2, 3]));
});
