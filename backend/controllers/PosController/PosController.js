const { Op } = require("sequelize");
const { Transaksi, sequelize } = require("../../models");
const { sertakanLengkap, formatTransaksi, jualDiKasir } = require("../../helpers/transaksi");
const tanggalWib = require("../../helpers/tanggalWib");
const KAFE = require("../../config/kafe");

const LABEL = { diproses: "diproses", siap_diambil: "siap diambil", selesai: "selesai" };
const BOLEH = { diproses: ["siap_diambil"], siap_diambil: ["selesai"], selesai: [] };

async function cariTransaksi(id, transaction) {
  if (!Number.isInteger(Number(id))) throw { name: "NotFound", message: "Transaksi tidak ditemukan" };
  const t = await Transaksi.findByPk(id, transaction ? { transaction, lock: transaction.LOCK.UPDATE } : { include: sertakanLengkap });
  if (!t) throw { name: "NotFound", message: "Transaksi tidak ditemukan" };
  return t;
}

const lengkap = async (id) => formatTransaksi(await cariTransaksi(id));

class PosController {
  // POST /pos/transaksi — pesanan di kasir, langsung dibayar.
  // { jenis_pesanan, items: [{ id_menu, jumlah, catatan_item? }], catatan?, pembayaran: { metode, nominal_bayar? } }
  static async buat(req, res, next) {
    try {
      const t = await sequelize.transaction((transaction) => jualDiKasir(req.body ?? {}, req.user.id, transaction));
      res.status(201).json(await lengkap(t.id_transaksi));
    } catch (error) {
      next(error);
    }
  }

  // PATCH /pos/transaksi/:id/status — { status }
  static async ubahStatus(req, res, next) {
    try {
      const { status } = req.body ?? {};
      if (!LABEL[status]) throw { name: "BadRequest", message: "Status tidak dikenal" };
      await sequelize.transaction(async (transaction) => {
        const t = await cariTransaksi(req.params.id, transaction);
        if (!BOLEH[t.status_pesanan].includes(status)) {
          throw { name: "BadRequest", message: `Status ${LABEL[t.status_pesanan]} tidak dapat diubah menjadi ${LABEL[status]}` };
        }
        await t.update({ status_pesanan: status }, { transaction });
      });
      res.status(200).json(await lengkap(req.params.id));
    } catch (error) {
      next(error);
    }
  }

  // GET /pos/transaksi?tanggal=YYYY-MM-DD&status= — default hari ini (WIB).
  static async daftar(req, res, next) {
    try {
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(req.query.tanggal || "") ? req.query.tanggal : tanggalWib(0);
      const where = {
        [Op.and]: [sequelize.where(sequelize.literal(`("Transaksi"."tanggal_waktu" AT TIME ZONE 'Asia/Jakarta')::date`), "=", tanggal)],
      };
      if (LABEL[req.query.status]) where.status_pesanan = req.query.status;
      const rows = await Transaksi.findAll({ where, include: sertakanLengkap, order: [["tanggal_waktu", "DESC"], ["id_transaksi", "DESC"]], limit: 500 });
      res.status(200).json(rows.map(formatTransaksi));
    } catch (error) {
      next(error);
    }
  }

  // GET /pos/transaksi/:id/struk
  static async struk(req, res, next) {
    try {
      res.status(200).json({ kafe: KAFE, ...(await lengkap(req.params.id)) });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = PosController;
