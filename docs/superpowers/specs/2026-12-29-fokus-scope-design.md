# Rancangan: Memfokuskan scope ke POS, inventory, dan forecasting

Tanggal: 29 Desember 2026 · Repo: `capstone_kel15` · Branch: `fitur/fokus-scope` · Status: disetujui dan dikerjakan 29 Desember 2026

Repo `capstone_project_kelompok15` tetap utuh sebagai versi lengkap dan tidak diubah oleh pekerjaan ini.

## 1. Alasan

Dosen penguji menilai scope produk terlalu luas dan meminta difokuskan. Produk dipusatkan pada tiga hal yang saling menyambung:

```
Kasir menjual (POS) -> stok berkurang otomatis lewat resep (inventory)
        |                                ^
        v                                |
Riwayat penjualan -> prediksi dan forecasting -> kebutuhan bahan 7 hari -> restok
```

## 2. Sasaran

- Setiap layar, API, dan tabel yang tersisa melayani salah satu dari tiga fokus, atau login dan pengelolaan akun.
- Aplikasi, database, dan ERD di laporan isinya sama.
- Versi lengkap di repo lama, beserta databasenya di laptop, tetap bisa dijalankan.
- Perbaikan setelah 17 Desember (menu dan foto asli kafe, logo, notifikasi stok, transaksi per tanggal, MAPE pembanding, pengaturan Vercel, percepatan pembaruan model) ikut terbawa.

**Bukan sasaran:** menambah fitur baru, termasuk halaman Menu & Resep (diputuskan tidak ditambah); mengganti desain tampilan; mengubah judul laporan capstone.

**Dianggap gagal walau jalan:** fitur lama hanya disembunyikan; tabel atau migrasi fitur lama masih ada di repo ini; versi lengkap di repo lama ikut rusak.

## 3. Pendekatan yang dipertimbangkan

| Pendekatan | Untung | Rugi |
|---|---|---|
| A. Bersihkan kode dan tabel di repo lama | Riwayat kerja kelompok dan Vercel tetap jalan | Migrasi dan riwayat fitur lama masih terlihat |
| B. Hapus kode saja, tabel dibiarkan | Risiko kecil | Database masih berisi tabel fitur lama |
| **C. Kerjakan di repo `capstone_kel15`** (dipilih pengguna) | Repo hanya memuat versi fokus, versi lengkap tetap utuh | Riwayat commit anggota tetap di repo lama, Vercel perlu dihubungkan ke repo baru |

Isi repo ini sekarang sama dengan versi 17 Desember. Pekerjaan dimulai dengan menyalin isi `main` terbaru dari repo lama (`6243268`), lalu dikecilkan. README menyebut repo lama sebagai tempat riwayat kerja kelompok.

## 4. Yang keluar

| Fitur | Diputuskan oleh |
|---|---|
| Presensi, denda, jadwal shift, absen WiFi | Pengguna, dari fokus yang diminta |
| Poin, voucher, reward | Pengguna, dari fokus yang diminta |
| Website customer: beranda, menu, keranjang, pesanan online, daftar akun, role customer | Pengguna |
| Penanda event | Pengguna |

## 5. Isi aplikasi setelahnya

Alamat utama langsung membuka halaman login. Alamat halaman customer yang lama diarahkan ke login. Ada 3 role:

| Role | Menu |
|---|---|
| Admin | Dashboard, Laporan Transaksi, Stok Bahan, Forecasting, Kelola Pengguna |
| Kasir | POS, Transaksi |
| Staff operasional | Lapor Stok |

- **Dashboard:** pendapatan, jumlah transaksi, dan rata-rata per transaksi hari itu; jumlah bahan yang perlu direstok (menggantikan kartu Karyawan Terlambat); peringatan stok minimum; penjualan 7 hari; 5 menu terlaris.
- **Forecasting (halaman tersendiri, isinya dipindah dari Dashboard):** grafik perkiraan penjualan 30 hari, prediksi menu 7 hari, kebutuhan bahan 7 hari, evaluasi model, dan tombol Perbarui.
- **Kelola Pengguna:** disatukan dengan Hak Akses. Dua tab: *Daftar Pengguna* (tambah, ubah, ubah role dengan konfirmasi, nonaktifkan) dan *Riwayat Perubahan Role*. Aturan "minimal satu admin aktif" tetap. Isian jam masuk kerja dihapus karena hanya dipakai presensi. Alamat lama `/admin/hak-akses` diarahkan ke halaman ini.
- **POS:** pilih menu, dine in atau take away, catatan, bayar tunai/QRIS/debit, struk. Tanpa nomor HP customer, voucher, dan panel pesanan masuk.
- **Transaksi kasir, struk, dan laporan:** tanpa kolom sumber, customer, voucher, dan poin.
- **Stok Bahan dan Lapor Stok:** tidak berubah.

## 6. Database

Dari 23 tabel menjadi 15. Karena repo ini mulai dari awal, semua migrasi lama diganti satu set migrasi baru yang hanya membuat tabel di bawah ini. Tidak ada tabel yang dibuat lalu dihapus lagi.

| Kelompok | Tabel |
|---|---|
| Akun | `Users`, `karyawan`, `riwayat_role` |
| POS | `Categories`, `Cuisines`, `transaksi`, `detail_transaksi`, `pembayaran` |
| Inventory | `bahan_baku`, `resep`, `riwayat_stok` |
| Forecasting | `prediksi_menu`, `hasil_forecasting`, `forecast_bahan`, `evaluasi_model` |

**Tidak dibuat lagi (8):** `pelanggan`, `presensi`, `jadwal_shift`, `pengaturan`, `reward`, `penukaran_poin`, `riwayat_poin`, `event`.

**Kolom yang tidak dibuat lagi:** `transaksi.id_pelanggan`, `transaksi.id_penukaran`, `transaksi.sumber_pesanan`, `transaksi.potongan_voucher`, `hasil_forecasting.id_event`, `karyawan.jam_masuk_jadwal`.

**Database di laptop:** nama bawaannya `kosan_mantan_pos`, berbeda dari repo lama (`kosan_mantan_db`), sehingga kedua versi bisa dipakai di laptop yang sama. Diisi ulang dari dataset Kaggle dengan `npm run db:setup`.

**Database online:** strukturnya berbeda, jadi dikosongkan lalu diisi ulang dengan `db:online:ulang`. Yang hilang adalah transaksi dan akun yang ditambahkan saat uji coba online.

## 7. API

- **Dihapus:** `/register`, `/pesanan*`, `/poin*`, `/reward*`, `/presensi*`, `/pengaturan*`, `/event*`, `/pos/voucher*`, `/pos/pesanan-masuk`, `/pos/transaksi/:id/bayar`, `/menu/terlaris`. Juga tambah/ubah/hapus menu dan daftar kategori, karena tidak ada layar yang memakainya.
- **Berubah:** `GET /menu` sekarang wajib login. `GET /dashboard` hanya berisi ringkasan.
- **Baru:** `GET /forecasting` (admin), berisi bagian forecasting yang sebelumnya ikut di `/dashboard`.
- Pembaruan model tiap malam dan cara memanggil service analitik tidak berubah.

## 8. Forecasting tanpa penanda event

Penanda event dikeluarkan dari bahan tebakan kedua model. Diukur pada database contoh dengan 7 tanggal mulai yang berbeda, rata-rata MAPE data uji:

| Model | Dengan event | Tanpa event |
|---|---|---|
| Prediksi menu | 12,80% | 12,48% |
| Forecasting transaksi | 9,51% | 9,42% |
| Forecasting pendapatan | 10,25% | 10,16% |

Tidak ada satu pun dari 7 tanggal itu yang menjadi lebih buruk. Penyebabnya, dataset Kaggle tidak memuat event, sehingga event contoh hanyalah tanggal buatan yang tidak berhubungan dengan penjualannya. Yang masih dipakai: hari, akhir pekan, tanggal, masa gajian, riwayat penjualan, dan harga.

## 9. Keterbatasan untuk ditulis di laporan

- Menu dan resep diisi lewat data awal, belum ada layar untuk mengubahnya.
- Forecasting tidak mengetahui hari libur, promo, atau acara khusus, sehingga lonjakan di hari itu tidak terprediksi.
- Data penjualan berasal dari dataset publik Kaggle yang dipetakan ke menu kafe, bukan transaksi asli kafe.

## 10. Urutan kerja

1. Salin isi `main` terbaru dari repo lama ke branch ini.
2. Backend: migrasi baru, model, API, data contoh, tes.
3. Analitik: keluarkan fitur event, tes.
4. Frontend: rute, menu, halaman Forecasting, gabungan Kelola Pengguna, POS dan laporan.
5. Dokumen: README, PANDUAN-UJI-COBA, DEPLOY-VERCEL, README backend dan analitik, serta `docs/RUANG-LINGKUP.md` baru berisi ruang lingkup, role, ERD 15 tabel, dan keterbatasan untuk disalin ke laporan. Dokumen rancangan fitur lama tidak dibawa.

## 11. Dianggap selesai bila

- Semua tes backend dan analitik lolos, dan frontend berhasil di-build.
- Database baru dari nol berhasil dibuat dan berisi tepat 15 tabel. Jumlah transaksi, porsi, dan pendapatan per hari sama dengan versi lengkap yang diisi pada hari yang sama.
- `db:online:ulang` berhasil mengganti database versi lengkap menjadi versi fokus (diuji di database tiruan).
- Ketiga role dicoba di browser: login, jual sampai struk, stok berkurang sesuai resep, lapor stok, perbarui model, ubah role.
- Tidak ada sisa presensi, denda, poin, voucher, akun customer, atau penanda event di layar maupun di kode, kecuali di dokumen rancangan ini dan catatan ruang lingkup.

## 12. Saat online

Tiga project Vercel yang ada dipakai lagi supaya alamat website tidak berubah: sambungan Git tiap project dipindah ke repo `capstone_kel15`, lalu database online diisi ulang dari laptop. Environment Variables tidak perlu diisi lagi. Langkah rincinya ditulis di DEPLOY-VERCEL.md. Sampai itu dilakukan, website online tetap menampilkan versi lengkap.
