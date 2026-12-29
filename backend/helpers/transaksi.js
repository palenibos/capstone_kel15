const { Cuisine, Transaksi, DetailTransaksi, Pembayaran, Karyawan, User } = require("../models");
const { kurangiStokDariTransaksi, cekStokPesanan } = require("./stok");

const JENIS = ["dine_in", "take_away"];
const METODE = ["tunai", "qris", "debit"];

const nama = (u) => (u ? u.fullName || u.username : null);
const teksAtauNull = (v, maks) => (typeof v === "string" && v.trim() ? v.trim().slice(0, maks) : null);

const sertakanLengkap = [
  { model: DetailTransaksi, as: "detail", include: [{ model: Cuisine, attributes: ["name", "imgUrl"] }] },
  { model: Pembayaran },
  { model: Karyawan, include: [{ model: User, attributes: ["fullName", "username"] }] },
];

function formatTransaksi(t) {
  const p = t.Pembayaran;
  return {
    id_transaksi: t.id_transaksi,
    no_transaksi: t.no_transaksi,
    tanggal_waktu: t.tanggal_waktu,
    jenis_pesanan: t.jenis_pesanan,
    status_pesanan: t.status_pesanan,
    subtotal: t.subtotal,
    pajak_pbjt: t.pajak_pbjt,
    total: t.total,
    catatan: t.catatan,
    kasir: t.Karyawan ? nama(t.Karyawan.User) : null,
    pembayaran: p
      ? { metode_pembayaran: p.metode_pembayaran, nominal_bayar: p.nominal_bayar, kembalian: p.kembalian, waktu_bayar: p.waktu_bayar }
      : null,
    // Urut sesuai urutan dimasukkan (database tidak menjamin urutan baris hasil include).
    items: [...(t.detail || [])].sort((a, b) => a.id_detail - b.id_detail).map((d) => ({
      id_menu: d.id_menu,
      nama: d.Cuisine?.name,
      imgUrl: d.Cuisine?.imgUrl,
      jumlah: d.jumlah,
      harga_satuan: d.harga_satuan,
      subtotal: d.subtotal,
      catatan_item: d.catatan_item,
    })),
  };
}

// Baris pesanan dengan harga dari database (harga dari frontend diabaikan). Menolak menu yang habis atau stok kurang.
async function susunDetail(items, transaction) {
  if (!Array.isArray(items) || items.length === 0) throw { name: "BadRequest", message: "Keranjang masih kosong" };
  for (const it of items) {
    if (!Number.isInteger(it?.jumlah) || it.jumlah < 1 || it.jumlah > 20) throw { name: "BadRequest", message: "Jumlah setiap menu 1 sampai 20" };
  }

  const ids = [...new Set(items.map((it) => Number(it.id_menu)))].filter(Number.isInteger);
  const menu = await Cuisine.findAll({ where: { id: ids }, transaction });
  const perId = Object.fromEntries(menu.map((m) => [m.id, m]));
  const detail = items.map((it) => {
    const m = perId[Number(it.id_menu)];
    if (!m) throw { name: "BadRequest", message: "Menu tidak ditemukan" };
    if (!m.isAvailable) throw { name: "BadRequest", message: `${m.name} sedang habis` };
    return { id_menu: m.id, jumlah: it.jumlah, harga_satuan: m.price, subtotal: m.price * it.jumlah, catatan_item: teksAtauNull(it.catatan_item, 120) };
  });

  await cekStokPesanan(detail.map((d) => ({ id_menu: d.id_menu, nama: perId[d.id_menu].name, jumlah: d.jumlah })), transaction);
  return detail;
}

// { metode, nominal_bayar? } -> { metode, nominal }. QRIS dan debit selalu sebesar total.
function periksaPembayaran(pembayaran, total) {
  const metode = typeof pembayaran?.metode === "string" ? pembayaran.metode.toLowerCase() : null;
  if (!METODE.includes(metode)) throw { name: "BadRequest", message: "Metode pembayaran harus tunai, QRIS, atau debit" };
  if (metode !== "tunai") return { metode, nominal: total };
  const n = pembayaran.nominal_bayar;
  if (n === undefined || n === null || n === "") throw { name: "BadRequest", message: "Nominal uang tunai wajib diisi" };
  if (!Number.isInteger(n)) throw { name: "BadRequest", message: "Nominal uang tunai harus bilangan bulat" };
  if (n < total) throw { name: "BadRequest", message: "Uang tunai kurang dari total" };
  return { metode, nominal: n };
}

// Penjualan di kasir: simpan transaksi, rincian, dan pembayaran, lalu kurangi stok sesuai resep.
// Harus dipanggil di dalam transaction agar semuanya tersimpan atau batal bersama.
async function jualDiKasir({ items, jenis_pesanan, catatan, pembayaran }, kasirUserId, transaction) {
  if (!JENIS.includes(jenis_pesanan)) throw { name: "BadRequest", message: "Jenis pesanan harus Makan di Tempat atau Bawa Pulang" };
  const detail = await susunDetail(items, transaction);
  const subtotal = detail.reduce((s, d) => s + d.subtotal, 0);
  const pajak = Math.round(0.1 * subtotal); // PBJT 10%
  const total = subtotal + pajak;
  const { metode, nominal } = periksaPembayaran(pembayaran, total);

  const kasir = await Karyawan.findOne({ where: { id_pengguna: kasirUserId }, transaction });
  if (!kasir) throw { name: "BadRequest", message: "Akun kasir belum terdaftar sebagai karyawan" };

  const sekarang = new Date();
  // Nomor transaksi diturunkan dari id agar selalu unik dan berurutan.
  const t = await Transaksi.create(
    {
      no_transaksi: `TMP-${sekarang.getTime()}-${Math.random().toString(36).slice(2, 10)}`,
      id_karyawan: kasir.id_karyawan,
      tanggal_waktu: sekarang,
      jenis_pesanan,
      status_pesanan: "diproses",
      subtotal,
      pajak_pbjt: pajak,
      total,
      catatan: teksAtauNull(catatan, 200),
    },
    { transaction }
  );
  await t.update({ no_transaksi: `TRX-${String(t.id_transaksi).padStart(4, "0")}` }, { transaction });
  await DetailTransaksi.bulkCreate(detail.map((d) => ({ ...d, id_transaksi: t.id_transaksi })), { transaction });
  await Pembayaran.create(
    { id_transaksi: t.id_transaksi, metode_pembayaran: metode, nominal_bayar: nominal, kembalian: nominal - total, status_pembayaran: "lunas", waktu_bayar: sekarang },
    { transaction }
  );
  await kurangiStokDariTransaksi(t, kasirUserId, transaction);
  return t;
}

module.exports = { sertakanLengkap, formatTransaksi, jualDiKasir };
