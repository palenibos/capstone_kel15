# Backend SIM Operasional Kosan Mantan Coffee

REST API (Express 5, Sequelize 6, PostgreSQL). Cara memasang dan menjalankan ada di [README utama](../README.md).

## Aturan umum

- Login: `POST /login` dengan `{ "email": "...", "password": "..." }`. Kolom `email` boleh diisi email atau username.
- Endpoint selain bagian Publik memerlukan header `Authorization: Bearer <access_token>`. Token berlaku 1 hari (`JWT_EXPIRES_IN`).
- Role dan status akun dibaca ulang dari database di setiap permintaan, jadi perubahan role atau penonaktifan akun langsung berlaku.
- Semua galat dibalas JSON `{ "message": "..." }` berbahasa Indonesia: 400 data tidak valid, 401 belum login atau sesi berakhir, 403 role tidak berhak, 404 data tidak ditemukan.
- Waktu memakai WIB (Asia/Jakarta). Transaksi baru disimpan setelah dibayar, jadi semua transaksi dihitung sebagai penjualan. Statusnya `diproses`, `siap_diambil`, atau `selesai`.

## Daftar endpoint

### Publik

| Method | Path | Keterangan |
|---|---|---|
| POST | `/login` | Login, membalas `access_token` dan data user |
| GET | `/jadwal/analitik-malam` | Pembaruan model tiap malam. Hanya untuk Cron Job Vercel, dilindungi `CRON_SECRET` |

### Semua role yang login

| Method | Path | Keterangan |
|---|---|---|
| GET | `/me` | Data akun yang sedang login |
| GET | `/menu` | Daftar menu (`?kategori=`, `?cari=`), status tersedia, dan `sisa_porsi` menurut stok bahan |

### Kasir (POS)

| Method | Path | Keterangan |
|---|---|---|
| POST | `/pos/transaksi` | Buat transaksi dan langsung dibayar (tunai, QRIS, debit). Stok bahan berkurang sesuai resep |
| GET | `/pos/transaksi` | Transaksi per tanggal (`?tanggal=YYYY-MM-DD`, default hari ini; `?status=`) |
| PATCH | `/pos/transaksi/:id/status` | Ubah status: diproses → siap_diambil → selesai |
| GET | `/pos/transaksi/:id/struk` | Data struk |

### Staff operasional (inventory)

| Method | Path | Keterangan |
|---|---|---|
| GET | `/stok` | Daftar bahan baku untuk dilaporkan |
| POST | `/stok/laporan` | Laporkan sisa stok (opname) |
| GET | `/stok/laporan/saya` | Riwayat laporan sendiri |

### Admin

| Method | Path | Keterangan |
|---|---|---|
| GET | `/dashboard` | Ringkasan penjualan satu hari (`?tanggal=`), jumlah bahan perlu restok, penjualan 7 hari, menu terlaris |
| GET | `/laporan` | Laporan penjualan (`?periode=harian\|mingguan\|bulanan&mulai=YYYY-MM-DD`) |
| GET, POST | `/bahan-baku` | Daftar atau tambah bahan baku |
| PUT | `/bahan-baku/:id` | Ubah data bahan baku |
| POST | `/bahan-baku/:id/masuk` | Catat bahan masuk |
| GET | `/bahan-baku/:id/riwayat` | Riwayat stok satu bahan |
| GET | `/notifikasi/stok` | Bahan yang menipis atau habis |
| GET | `/forecasting` | Perkiraan penjualan 30 hari, prediksi menu beserta pembandingnya (penjualan 7 hari sebelumnya), kebutuhan bahan 7 hari, dan evaluasi model |
| POST | `/analitik/perbarui` | Latih ulang model di service analitik |
| GET, POST | `/users` | Daftar atau tambah akun |
| GET, PUT | `/users/:id` | Detail atau ubah akun |
| PATCH | `/users/:id/status` | Aktifkan atau nonaktifkan akun |
| PATCH | `/users/:id/role` | Ubah role (dicatat di riwayat role) |
| GET | `/riwayat-role` | Riwayat perubahan role |

## Pengujian

```bash
npm test
```

Tes memakai database terpisah `<DB_NAME>_test` yang dibuat ulang setiap kali tes dijalankan.
