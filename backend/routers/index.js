const express = require("express");
const router = express.Router();

const UserController = require("../controllers/UserController/UserController.js");
const PenggunaController = require("../controllers/PenggunaController/PenggunaController.js");
const CuisineController = require("../controllers/CuisineController/CuisineController");
const PosController = require("../controllers/PosController/PosController");
const StokController = require("../controllers/StokController/StokController");
const DashboardController = require("../controllers/DashboardController/DashboardController");
const LaporanController = require("../controllers/LaporanController/LaporanController");
const ForecastingController = require("../controllers/ForecastingController/ForecastingController");
const AnalitikController = require("../controllers/AnalitikController/AnalitikController");
const { rutePerbaruiMalam } = require("../jobs/analitikMalam");
const authentication = require("../middlewares/authentication.js");
const authorize = require("../middlewares/authorize");

// --- PUBLIK ---
router.get("/", (req, res) => {
  res.send("Hello, World!");
});
router.post("/login", UserController.login);
// Dipanggil Cron Job Vercel tiap malam; dilindungi CRON_SECRET (lihat jobs/analitikMalam.js).
router.get("/jadwal/analitik-malam", rutePerbaruiMalam);

// --- PERLU LOGIN ---
router.use(authentication);

router.get("/me", UserController.me);

// POS (kasir)
router.get("/menu", CuisineController.fetchAllCuisine);
router.post("/pos/transaksi", authorize("kasir"), PosController.buat);
router.get("/pos/transaksi", authorize("kasir"), PosController.daftar);
router.patch("/pos/transaksi/:id/status", authorize("kasir"), PosController.ubahStatus);
router.get("/pos/transaksi/:id/struk", authorize("kasir"), PosController.struk);

// Inventory: staff operasional melapor, admin mengelola
router.get("/stok", authorize("staff_operasional"), StokController.daftarUntukStaff);
router.post("/stok/laporan", authorize("staff_operasional"), StokController.laporStok);
router.get("/stok/laporan/saya", authorize("staff_operasional"), StokController.laporanSaya);
router.get("/bahan-baku", authorize("admin"), StokController.daftarAdmin);
router.post("/bahan-baku", authorize("admin"), StokController.tambah);
router.put("/bahan-baku/:id", authorize("admin"), StokController.ubah);
router.post("/bahan-baku/:id/masuk", authorize("admin"), StokController.bahanMasuk);
router.get("/bahan-baku/:id/riwayat", authorize("admin"), StokController.riwayat);
router.get("/notifikasi/stok", authorize("admin"), StokController.notifikasi);

// Ringkasan dan laporan penjualan (admin)
router.get("/dashboard", authorize("admin"), DashboardController.ringkasan);
router.get("/laporan", authorize("admin"), LaporanController.lihat);

// Forecasting (admin): hasil model, dan latih ulang model di service Python
router.get("/forecasting", authorize("admin"), ForecastingController.lihat);
router.post("/analitik/perbarui", authorize("admin"), AnalitikController.perbarui);

// Kelola pengguna dan role (admin)
router.get("/users", authorize("admin"), PenggunaController.daftar);
router.post("/users", authorize("admin"), PenggunaController.tambah);
router.get("/users/:id", authorize("admin"), PenggunaController.detail);
router.put("/users/:id", authorize("admin"), PenggunaController.ubah);
router.patch("/users/:id/status", authorize("admin"), PenggunaController.ubahStatus);
router.patch("/users/:id/role", authorize("admin"), PenggunaController.ubahRole);
router.get("/riwayat-role", authorize("admin"), PenggunaController.riwayatRole);

module.exports = router;
