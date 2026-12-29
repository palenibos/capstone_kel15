// Sumber "waktu sekarang" untuk fitur yang bergantung tanggal (laporan, forecasting).
// Di produksi selalu jam server; tes boleh mengaturnya lewat atur().
let tetap = null;

module.exports = {
  sekarang: () => (tetap ? new Date(tetap.getTime()) : new Date()),
  atur: (date) => {
    tetap = date ? new Date(date.getTime()) : null;
  },
};
