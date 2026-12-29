const { sequelize } = require("../../models");
const tanggalWib = require("../../helpers/tanggalWib");
const { sekarang } = require("../../helpers/waktu");
const { TANGGAL, persen } = require("../../helpers/penjualan");

const pilih = (sql, replacements) => sequelize.query(sql, { replacements, type: sequelize.QueryTypes.SELECT });

class ForecastingController {
  // GET /forecasting — hasil model terakhir: forecasting 30 hari mulai hari ini (WIB), 5 menu paling berpotensi
  // laku dan kebutuhan bahan 7 hari ke depan, serta evaluasi modelnya. Prediksi yang harinya sudah lewat tidak ikut.
  static async lihat(req, res, next) {
    try {
      const hariIni = tanggalWib(0, sekarang());
      const [prediksi, forecasting, kebutuhan, evaluasi] = await Promise.all([
        pilih(
          // Pembanding: penjualan 7 hari terakhir yang ada datanya sebelum periode prediksi. Bila data berhenti beberapa
          // hari lalu, tujuh harinya ikut mundur, supaya hari kosong tidak membuat prediksi terlihat melonjak.
          `WITH p AS (
             SELECT * FROM prediksi_menu
             WHERE dibuat_pada = (SELECT max(dibuat_pada) FROM prediksi_menu) AND periode_selesai >= :hariIni
             ORDER BY perkiraan_porsi DESC, id_menu LIMIT 5
           ), akhir AS (
             SELECT max(${TANGGAL}) AS tanggal FROM transaksi t WHERE ${TANGGAL} < (SELECT min(periode_mulai) FROM p)
           ), lalu AS (
             SELECT d.id_menu, sum(d.jumlah)::int AS porsi
             FROM detail_transaksi d JOIN transaksi t ON t.id_transaksi = d.id_transaksi CROSS JOIN akhir
             WHERE ${TANGGAL} BETWEEN akhir.tanggal - 6 AND akhir.tanggal GROUP BY d.id_menu
           )
           SELECT p.id_menu, c.name, p.perkiraan_porsi, p.dibuat_pada,
                  to_char(p.periode_mulai, 'YYYY-MM-DD') AS periode_mulai, to_char(p.periode_selesai, 'YYYY-MM-DD') AS periode_selesai,
                  coalesce(lalu.porsi, 0) AS porsi_lalu,
                  to_char(akhir.tanggal - 6, 'YYYY-MM-DD') AS lalu_mulai, to_char(akhir.tanggal, 'YYYY-MM-DD') AS lalu_selesai
           FROM p JOIN "Cuisines" c ON c.id = p.id_menu CROSS JOIN akhir LEFT JOIN lalu ON lalu.id_menu = p.id_menu
           ORDER BY p.perkiraan_porsi DESC, p.id_menu`,
          { hariIni }
        ),
        pilih(
          `SELECT to_char(f.tanggal_prediksi, 'YYYY-MM-DD') AS tanggal, f.perkiraan_transaksi, f.perkiraan_pendapatan
           FROM hasil_forecasting f
           WHERE f.tanggal_prediksi >= :hariIni AND f.tanggal_prediksi < :hariIni::date + 30
             AND f.dibuat_pada = (SELECT max(dibuat_pada) FROM hasil_forecasting)
           ORDER BY f.tanggal_prediksi`,
          { hariIni }
        ),
        pilih(
          `SELECT b.id_bahan, b.nama_bahan, b.satuan, sum(fb.perkiraan_kebutuhan) AS kebutuhan, b.stok_saat_ini
           FROM forecast_bahan fb
           JOIN hasil_forecasting f ON f.id_forecast = fb.id_forecast
           JOIN bahan_baku b ON b.id_bahan = fb.id_bahan
           WHERE f.tanggal_prediksi >= :hariIni AND f.tanggal_prediksi < :hariIni::date + 7
             AND f.dibuat_pada = (SELECT max(dibuat_pada) FROM hasil_forecasting)
           GROUP BY b.id_bahan ORDER BY b.nama_bahan`,
          { hariIni }
        ),
        pilih(
          `SELECT model, algoritma, mae::float AS mae, rmse::float AS rmse, mape::float AS mape, mape_pembanding::float AS mape_pembanding, jumlah_latih, jumlah_uji,
                  to_char(data_mulai, 'YYYY-MM-DD') AS data_mulai, to_char(data_selesai, 'YYYY-MM-DD') AS data_selesai, dibuat_pada
           FROM evaluasi_model
           WHERE dibuat_pada = (SELECT max(dibuat_pada) FROM evaluasi_model)
           ORDER BY id_evaluasi`
        ),
      ]);

      res.status(200).json({
        forecasting,
        prediksi_menu: {
          diperbarui: prediksi[0]?.dibuat_pada || null,
          pembanding: prediksi[0]?.lalu_mulai ? { mulai: prediksi[0].lalu_mulai, selesai: prediksi[0].lalu_selesai } : null,
          items: prediksi.map(({ dibuat_pada, lalu_mulai, lalu_selesai, ...p }) => ({ ...p, persen: persen(p.perkiraan_porsi, p.porsi_lalu) })),
        },
        kebutuhan_bahan: kebutuhan.map((b) => {
          // Dibulatkan ke atas: tidak ada 0,4 pcs, dan pembulatan ke atas aman untuk keputusan restok.
          const butuh = Math.ceil(Number(b.kebutuhan) - 1e-9);
          const stok = Number(b.stok_saat_ini);
          return { id_bahan: b.id_bahan, nama_bahan: b.nama_bahan, satuan: b.satuan, kebutuhan: butuh, stok_saat_ini: stok, status: stok < butuh ? "restok" : "cukup" };
        }),
        evaluasi_model: {
          diperbarui: evaluasi[0]?.dibuat_pada || null,
          items: evaluasi.map(({ dibuat_pada, ...e }) => e),
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = ForecastingController;
