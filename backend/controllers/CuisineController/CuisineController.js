const { Op } = require("sequelize");
const { Cuisine, Category } = require("../../models");
const { sisaPorsiMenu } = require("../../helpers/stok");

class CuisineController {
  // GET /menu?kategori=&cari= — daftar menu untuk POS beserta sisa porsi menurut stok bahan.
  static async fetchAllCuisine(req, res, next) {
    try {
      const { kategori, cari } = req.query;
      const where = {};
      if (cari) where.name = { [Op.iLike]: `%${cari}%` };
      const cuisines = await Cuisine.findAll({
        where,
        include: [{ model: Category, attributes: ["id", "name"], ...(kategori ? { where: { name: kategori } } : {}) }],
        order: [["id", "ASC"]],
      });
      const sisa = await sisaPorsiMenu();
      res.status(200).json(cuisines.map((c) => ({ ...c.toJSON(), sisa_porsi: sisa[c.id] ?? null })));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = CuisineController;
