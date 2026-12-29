# Fokus Scope (POS, Inventory, Forecasting) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengecilkan SIM Operasional Kosan Mantan Coffee menjadi POS, inventory, dan forecasting dengan 3 role dan 15 tabel.

**Architecture:** Isi versi lengkap (`6243268`) disalin, lalu dikecilkan lapis demi lapis: database dan API, analitik, frontend, dokumen. Migrasi lama diganti satu set migrasi baru. Bagian forecasting dipisah dari `/dashboard` menjadi `/forecasting`.

**Tech Stack:** Express 5, Sequelize 6, PostgreSQL, Jest; FastAPI, pandas, scikit-learn, pytest; React 19, Vite, Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-12-29-fokus-scope-design.md`

## Global Constraints

- Tepat 15 tabel aplikasi: `Users`, `karyawan`, `riwayat_role`, `Categories`, `Cuisines`, `transaksi`, `detail_transaksi`, `pembayaran`, `bahan_baku`, `resep`, `riwayat_stok`, `prediksi_menu`, `hasil_forecasting`, `forecast_bahan`, `evaluasi_model`.
- 3 role: `admin`, `kasir`, `staff_operasional`.
- Nama database bawaan `kosan_mantan_pos`.
- Tidak ada sisa presensi, denda, poin, voucher, akun customer, atau penanda event di kode maupun layar, kecuali dokumen rancangan, rencana ini, dan catatan ruang lingkup.
- Teks layar dan pesan galat berbahasa Indonesia. Tidak ada fitur baru dan tidak ada perubahan gaya tampilan.
- Repo `capstone_project_kelompok15` dan website online tidak disentuh.

## Keputusan pelaksana

- `status_pesanan` hanya `diproses`, `siap_diambil`, `selesai`. Status `menunggu_pembayaran` dan `batal` hanya terjadi pada pesanan website, sedangkan transaksi POS selalu langsung dibayar. Karena itu saringan "sudah dibayar" di laporan, dashboard, dan analitik ikut hilang.
- `GET /menu/:id` ikut dihapus karena hanya dipakai halaman detail menu customer.
- `TRUST_PROXY` dihapus karena hanya dipakai aturan absen WiFi.

## Review Focus

- Browser yang masih menyimpan sesi versi lama (role `customer` atau beranda `/staff/presensi`): harus sampai ke halaman login atau Lapor Stok, tidak berputar terus. (Task 4)
- Alamat lama dari bookmark (`/keranjang`, `/poin`, `/admin/hak-akses`, `/admin/presensi`): diarahkan, bukan layar kosong. (Task 4)
- Dua kasir membayar bersamaan saat stok tinggal cukup untuk satu: hanya satu yang berhasil. (Task 1)
- Halaman Forecasting sebelum model pernah dijalankan, dan data prediksi yang sudah lewat tanggalnya: tampil pesan kosong, bukan galat. (Task 2 dan 4)
- Database online yang masih berisi versi lengkap: `db:online:siapkan` berhenti dengan petunjuk memakai `db:online:ulang`, bukan galat SQL. (Task 1)

---

### Task 1: Database, model, data contoh, dan API inti

**Files:**
- Create: `backend/migrations/20261229000001-akun.js`, `…000002-pos.js`, `…000003-inventory.js`, `…000004-forecasting.js`; `backend/helpers/tanggal.js`; `backend/seeders/…-karyawan-seed.js`
- Delete: 13 migrasi lama; model/controller/helper/seeder/data/tes `pelanggan`, `presensi`, `jadwalShift`, `pengaturan`, `reward`, `penukaranPoin`, `riwayatPoin`, `event`, `voucher`, `jaringan`, `aturanAbsen`, `pesanan`, `category`
- Modify: `models/{user,karyawan,transaksi,hasilForecasting,cuisine}.js`, `helpers/{transaksi,pengguna,penjualan,generateTransaksi,imporKaggle}.js`, `controllers/{Pos,Laporan,Pengguna,User,Cuisine}Controller`, `middlewares/errorHandler.js`, `app.js`, `routers/index.js`, `config/config.js`, `.env.example`, `scripts/databaseOnline.js`, `data/{users,karyawan}.json`
- Test: `backend/tests/*.test.js`

**Interfaces — Produces:**
- `helpers/tanggal.js`: `geserTanggal(tanggal, n)`, `seninDari(tanggal)`, `tanggalValid(t)`
- `helpers/transaksi.js`: `jualDiKasir({ items, jenis_pesanan, catatan, pembayaran }, userId, transaction) -> Transaksi`, `formatTransaksi(t)`, `sertakanLengkap`
- `formatTransaksi` membalas `id_transaksi, no_transaksi, tanggal_waktu, jenis_pesanan, status_pesanan, subtotal, pajak_pbjt, total, catatan, kasir, pembayaran, items`

- [ ] **Step 1: Tulis tes yang gagal.** `skema.test.js`: daftar tabel schema public (tanpa `SequelizeMeta`/`SequelizeData`) sama persis dengan 15 nama; kolom yang dilarang tidak ada; `status_pesanan` menolak `menunggu_pembayaran` dan `batal`. `rute.test.js`: setiap alamat yang dihapus membalas 404 untuk admin yang login; `GET /menu` tanpa token 401. `pos.test.js`: respons tepat berisi kunci `formatTransaksi`; dua `POST /pos/transaksi` serentak dengan stok cukup untuk satu -> status `[201, 400]`. `configDatabase`/`databaseOnline`: perintah `cek` pada database versi lengkap keluar kode 1 dan menyebut `db:online:ulang`. Seed: 6 pengguna, 5 karyawan, 0 tabel lama.
- [ ] **Step 2: Jalankan, pastikan gagal.** `npx jest --runInBand`
- [ ] **Step 3: Implementasi** migrasi, model, data, helper, controller, dan router sampai tes lolos.
- [ ] **Step 4: Jalankan seluruh tes backend.** Semua lolos kecuali yang menunggu Task 2.
- [ ] **Step 5: Commit** "Database dan API hanya untuk POS, inventory, dan akun"

### Task 2: `/dashboard` ringkas dan `/forecasting`

**Files:** Create `backend/controllers/ForecastingController/ForecastingController.js`, `backend/tests/forecasting.test.js`; Modify `DashboardController.js`, `routers/index.js`, `tests/dashboard.test.js`

**Interfaces — Produces:**
- `GET /dashboard?tanggal=` -> `{ tanggal, ringkasan: { pendapatan, transaksi, rata_rata, bahan_perlu_restok }, penjualan_7_hari, menu_terlaris }`; `bahan_perlu_restok` = jumlah bahan aktif dengan stok <= stok minimum (sama dengan `/notifikasi/stok`)
- `GET /forecasting` (admin) -> `{ prediksi_menu, forecasting, kebutuhan_bahan, evaluasi_model }`, bentuk sama dengan sebelumnya tanpa `event`

- [ ] **Step 1:** Tes: kunci `/dashboard` tepat seperti di atas; `bahan_perlu_restok` = panjang `/notifikasi/stok` dan 0 bila semua di atas minimum; `/forecasting` 403 untuk kasir, kosong tanpa data, 30 hari mulai hari ini, prediksi yang seluruh periodenya sudah lewat tidak ditampilkan sebagai forecasting.
- [ ] **Step 2:** Jalankan, gagal. **Step 3:** Implementasi. **Step 4:** Semua tes backend lolos. **Step 5:** Commit.

### Task 3: Analitik tanpa penanda event

**Files:** Modify `analytics/app/{data,fitur,pipeline,konfigurasi}.py` dan tes

- [ ] **Step 1:** Tes: `KOLOM_FORECAST` dan `KOLOM_MENU` tidak memuat kolom event; `hasil_forecasting` disimpan tanpa `id_event`; database bawaan `kosan_mantan_pos`. **Step 2:** Gagal. **Step 3:** Implementasi. **Step 4:** `python -m pytest` lolos. **Step 5:** Commit.

### Task 4: Frontend

**Files:** Create `pages/admin/Forecasting.jsx`, `components/kasir/{FotoMenu,Stepper}.jsx`; Modify `App.jsx`, `layouts/menuInternal.js`, `utils/{auth,statusPesanan}.js`, `Dashboard.jsx`, `KelolaPengguna.jsx`, `FormPengguna.jsx`, `Pos.jsx`, `Transaksi.jsx`, `StrukModal.jsx`, `ModalBayar.jsx`, `LaporanTransaksi.jsx`, `LineChart.jsx`, `LoginPage.jsx`; Delete halaman, komponen, dan layout customer, presensi, jadwal, jaringan, voucher, event, HakAkses, keranjang

- [ ] **Step 1:** Rute: `/` -> `/login`; `*` -> `/login`; `/admin/hak-akses` -> `/admin/pengguna`; `/staff` -> `/staff/lapor-stok`; sesi dengan role di luar 3 role dihapus lalu ke login.
- [ ] **Step 2:** Halaman Forecasting (dipindah dari Dashboard), Dashboard ringkas, Kelola Pengguna dua tab dengan ubah role + konfirmasi, POS/Transaksi/Struk/Laporan tanpa sumber, customer, voucher, poin.
- [ ] **Step 3:** `npm run build` berhasil; `npm run lint` tidak menambah galat baru.
- [ ] **Step 4:** Commit.

### Task 5: Dokumen

**Files:** Modify `README.md`, `PANDUAN-UJI-COBA.md`, `DEPLOY-VERCEL.md`, `backend/README.md`, `analytics/README.md`, `backend/data/kaggle/README.md`; Create `docs/RUANG-LINGKUP.md`

- [ ] **Step 1:** Tulis sesuai bagian 9, 10 butir 5, dan 12 rancangan. **Step 2:** Setiap perintah dan alamat di dokumen ada di kode. **Step 3:** Commit.

### Task 6: Pemeriksaan akhir

- [ ] Database baru dari `npm run db:setup` berisi tepat 15 tabel; transaksi, porsi, dan pendapatan per hari sama dengan versi lengkap yang diisi pada hari yang sama.
- [ ] `db:online:ulang` pada database tiruan versi lengkap menghasilkan versi fokus.
- [ ] Browser, 3 role: login, jual sampai struk, stok berkurang sesuai resep, lapor stok, perbarui model, ubah role, sesi lama, alamat lama.
- [ ] Pencarian sisa kata fitur lama di kode bersih. Seluruh tes backend dan analitik lolos, build berhasil.
