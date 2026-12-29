// Potongan SQL yang dipakai bersama dashboard dan laporan, supaya angkanya selalu sama.
// Semua baris transaksi dihitung sebagai penjualan karena transaksi baru tersimpan setelah dibayar.

// Tanggal dan jam transaksi menurut WIB.
const TANGGAL = `(t.tanggal_waktu AT TIME ZONE 'Asia/Jakarta')::date`;
const JAM = `extract(hour FROM t.tanggal_waktu AT TIME ZONE 'Asia/Jakarta')::int`;

// Perubahan dalam persen (1 desimal). null bila pembandingnya nol.
const persen = (sekarang, sebelum) => (sebelum ? Math.round(((sekarang - sebelum) / sebelum) * 1000) / 10 : null);

module.exports = { TANGGAL, JAM, persen };
