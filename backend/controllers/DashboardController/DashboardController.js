const { sequelize } = require("../../models");
const tanggalWib = require("../../helpers/tanggalWib");
const { TANGGAL, persen } = require("../../helpers/penjualan");
const { geserTanggal: geser, tanggalValid } = require("../../helpers/tanggal");
const { BAHAN_PERLU_RESTOK } = require("../../helpers/stok");

const pilih = (sql, replacements) => sequelize.query(sql, { replacements, type: sequelize.QueryTypes.SELECT });

class DashboardController {
  // GET /dashboard?tanggal=YYYY-MM-DD (default hari ini, WIB)
  static async ringkasan(req, res, next) {
    try {
      const tanggal = req.query.tanggal || tanggalWib(0);
      if (!tanggalValid(tanggal)) {
        throw { name: "BadRequest", message: "Format tanggal harus YYYY-MM-DD" };
      }
      const awalMinggu = geser(tanggal, -6);

      const [harian, terlaris, [restok]] = await Promise.all([
        pilih(
          `SELECT to_char(g::date, 'YYYY-MM-DD') AS tanggal,
                  coalesce(sum(t.total), 0)::bigint AS pendapatan, count(t.id_transaksi)::int AS transaksi
           FROM generate_series(:dari::date, :sampai::date, '1 day') g
           LEFT JOIN transaksi t ON ${TANGGAL} = g::date
           GROUP BY g ORDER BY g`,
          { dari: geser(tanggal, -7), sampai: tanggal }
        ),
        pilih(
          `SELECT c.id, c.name, sum(d.jumlah)::int AS terjual, sum(d.subtotal)::bigint AS pendapatan
           FROM detail_transaksi d
           JOIN transaksi t ON t.id_transaksi = d.id_transaksi
           JOIN "Cuisines" c ON c.id = d.id_menu
           WHERE ${TANGGAL} BETWEEN :awal AND :akhir
           GROUP BY c.id ORDER BY terjual DESC, c.id LIMIT 5`,
          { awal: `${tanggal.slice(0, 8)}01`, akhir: tanggal }
        ),
        // Stok selalu keadaan sekarang, bukan pada tanggal yang dipilih (riwayat stok per hari tidak disimpan).
        pilih(`SELECT count(*)::int AS jumlah FROM bahan_baku WHERE ${BAHAN_PERLU_RESTOK}`),
      ]);

      const perHari = harian.map((h) => {
        const hariKe = new Date(`${h.tanggal}T00:00:00Z`).getUTCDay();
        return { tanggal: h.tanggal, pendapatan: Number(h.pendapatan), transaksi: h.transaksi, akhir_pekan: hariKe === 0 || hariKe === 6 };
      });
      const ini = perHari.at(-1);
      const lalu = perHari.at(-2);
      const rata = (h) => (h.transaksi ? Math.round(h.pendapatan / h.transaksi) : 0);

      res.status(200).json({
        tanggal,
        ringkasan: {
          pendapatan: { nilai: ini.pendapatan, kemarin: lalu.pendapatan, persen: persen(ini.pendapatan, lalu.pendapatan) },
          transaksi: { nilai: ini.transaksi, kemarin: lalu.transaksi, persen: persen(ini.transaksi, lalu.transaksi) },
          rata_rata: { nilai: rata(ini), kemarin: rata(lalu), persen: persen(rata(ini), rata(lalu)) },
          bahan_perlu_restok: restok.jumlah,
        },
        penjualan_7_hari: perHari.filter((h) => h.tanggal >= awalMinggu),
        menu_terlaris: terlaris.map((m) => ({ id: m.id, name: m.name, terjual: m.terjual, pendapatan: Number(m.pendapatan) })),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = DashboardController;
