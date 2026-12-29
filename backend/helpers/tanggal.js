// Hitungan tanggal kalender dalam bentuk teks YYYY-MM-DD (tanpa jam, jadi tidak terpengaruh zona waktu).

// Tanggal digeser n hari.
function geserTanggal(tanggal, n) {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Senin dari minggu yang memuat tanggal itu (minggu Senin–Minggu).
function seninDari(tanggal) {
  const hari = new Date(`${tanggal}T00:00:00Z`).getUTCDay();
  return geserTanggal(tanggal, hari === 0 ? -6 : 1 - hari);
}

function tanggalValid(t) {
  if (typeof t !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
}

module.exports = { geserTanggal, seninDari, tanggalValid };
