# Panduan Menjalankan dan Uji Coba

Panduan untuk anggota kelompok yang ingin menjalankan SIM Operasional Kosan Mantan Coffee di laptop sendiri dan mencoba akses tiap role. Perintah di bawah ditulis untuk **Windows PowerShell**. Jalankan satu per satu.

## 0. Sebelum mulai

Repo ini private. Terima dulu undangan *collaborator* yang masuk ke email GitHub kamu, baru repo bisa di-clone.

Pasang program berikut (cukup sekali):

| Program | Versi | Catatan |
|---|---|---|
| [Git](https://git-scm.com/downloads) | terbaru | |
| [Node.js](https://nodejs.org) | 20 atau lebih baru (disarankan versi LTS) | |
| [PostgreSQL](https://www.postgresql.org/download/) | versi yang masih didukung | Catat password user `postgres` yang kamu buat saat instalasi |
| [Python](https://www.python.org/downloads/) | 3.10 atau lebih baru | Saat instalasi di Windows, centang **Add python.exe to PATH** |

Repo ini berisi versi yang difokuskan ke POS, inventory, dan forecasting. Versi lengkap sebelumnya ada di repo `capstone_project_kelompok15`. Keduanya bisa dipasang di laptop yang sama karena folder dan databasenya berbeda, tetapi jangan dijalankan bersamaan (port-nya sama).

## 1. Ambil kode

```powershell
git clone https://github.com/palenibos/capstone_kel15.git
```

```powershell
cd capstone_kel15
```

## 2. Pasang dependensi

Dependensi Node.js (folder utama, backend, dan frontend):

```powershell
npm run install:all
```

Service analitik (Python), dari folder `analytics`:

```powershell
cd analytics
```

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\pip install -r requirements-dev.txt
```

```powershell
cd ..
```

## 3. Atur file `.env`

```powershell
Copy-Item backend\.env.example backend\.env
```

```powershell
Copy-Item frontend\.env.example frontend\.env
```

```powershell
notepad backend\.env
```

Di Notepad, isi dua baris ini lalu simpan:

- `DB_PASSWORD=` → password PostgreSQL di laptop kamu sendiri
- `JWT_SECRET=` → teks acak apa saja, misalnya `kosanmantan-rahasia-lokal`

Baris lain biarkan seperti semula, termasuk `DB_NAME=kosan_mantan_pos`. **Jangan menyalin file `.env` dari repo lama**, karena isinya menunjuk ke database versi lengkap. File `.env` tidak ikut ter-upload ke GitHub (sudah diabaikan Git), jadi password tiap orang tetap di laptop masing-masing.

## 4. Siapkan database

Pertama kali:

```powershell
npm run db:setup
```

Perintah ini membuat database `kosan_mantan_pos`, 15 tabel, dan data contoh: akun, menu, resep, stok, dan transaksi 181 hari.

Kalau database sudah pernah dibuat, atau ingin mengulang dari awal, pakai `db:reset`. **Semua data di database lokal akan dihapus.**

```powershell
npm --prefix backend run db:reset
```

Riwayat transaksi contoh berakhir di hari perintah ini dijalankan. Jalankan ulang `db:reset` sebelum demo kalau sudah lewat beberapa hari.

## 5. Jalankan

```powershell
npm run dev
```

Backend, frontend, dan analitik berjalan bersamaan di satu terminal. Setelah muncul tulisan `Local: http://localhost:5173`, buka **http://localhost:5173** di browser. Yang terbuka langsung halaman login.

Untuk menghentikan, tekan `Ctrl+C`. Kalau muncul *Terminate batch job (Y/N)?*, jawab `Y`.

## 6. Akun uji coba

Semua akun berpassword **`password123`**. Login di http://localhost:5173/login bisa pakai **email atau username**.

| Role | Nama | Username | Email | Setelah login masuk ke |
|---|---|---|---|---|
| Admin | Admin Kafe | `admin` | admin@kosanmantan.id | `/admin` |
| Kasir | Andi Pratama | `andi.pratama` | andi@kosanmantan.id | `/kasir` |
| Kasir | Citra Lestari | `citra.lestari` | citra@kosanmantan.id | `/kasir` |
| Staff operasional (Barista) | Budi Santoso | `budi.santoso` | budi@kosanmantan.id | `/staff/lapor-stok` |
| Staff operasional (Barista) | Dewi Anggraini | `dewi.anggraini` | dewi@kosanmantan.id | `/staff/lapor-stok` |
| Staff operasional (Chef) | Eko Kurniawan | `eko.kurniawan` | eko@kosanmantan.id | `/staff/lapor-stok` |

Akun baru dibuat oleh admin di menu **Kelola Pengguna**.

### Menu yang bisa diakses tiap role

| Role | Menu |
|---|---|
| Admin | Dashboard, Laporan Transaksi, Stok Bahan, Forecasting, Kelola Pengguna, dan notifikasi stok (lonceng di kanan atas) |
| Kasir | POS, Transaksi (termasuk cetak struk) |
| Staff operasional | Lapor Stok |

## 7. Skenario uji coba

### Uji batasan akses

Halaman yang bukan haknya harus tidak bisa dibuka. Coba ketik alamatnya langsung di browser:

| Login sebagai | Buka alamat | Hasil yang benar |
|---|---|---|
| Belum login | http://localhost:5173/admin | Diarahkan ke halaman login |
| Kasir | http://localhost:5173/staff/lapor-stok | Dikembalikan ke `/kasir` |
| Kasir | http://localhost:5173/admin | Dikembalikan ke `/kasir` |
| Staff operasional | http://localhost:5173/kasir | Dikembalikan ke `/staff/lapor-stok` |
| Admin | http://localhost:5173/kasir | Dikembalikan ke `/admin` |

### Uji alur utama

Urutan ini menunjukkan hubungan POS, inventory, dan forecasting:

1. **Admin** (`admin`): buka **Stok Bahan** dan catat stok *Churros Beku*.
2. **Kasir** (`andi.pratama`): di **POS**, tambahkan 2 Churros, tekan **Proses Pembayaran**, pilih Tunai, lalu **Uang pas** dan **Konfirmasi Pembayaran**. Cetak struknya. Di menu **Transaksi**, ubah statusnya menjadi *Siap diambil*, lalu *Selesai*.
3. **Admin**: buka **Stok Bahan** lagi. *Churros Beku* berkurang 10 pcs (resep 5 pcs per porsi), dan transaksinya tercatat di riwayat bahan itu.
4. **Staff operasional** (`budi.santoso`): di **Lapor Stok**, isi sisa stok sebenarnya untuk satu bahan lalu kirim. Stok di halaman admin ikut berubah.
5. **Admin**: buka **Forecasting**, lalu tekan **Perbarui**. Setelah beberapa detik muncul grafik perkiraan 7/14/30 hari, prediksi menu, perkiraan kebutuhan bahan (bertanda *Restok* bila melebihi stok), dan evaluasi model.
6. **Admin**: buka **Dashboard** dan **Laporan Transaksi**. Penjualan dari langkah 2 sudah ikut terhitung.
7. **Admin**: di **Kelola Pengguna**, tambahkan akun kasir baru, ubah role-nya, lalu lihat catatannya di tab **Riwayat Perubahan Role**.

## 8. Kalau ada masalah

| Pesan / gejala | Penyebab dan solusi |
|---|---|
| `npm.ps1 cannot be loaded because running scripts is disabled` | PowerShell memblokir skrip. Jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, jawab `Y`, lalu ulangi perintahnya |
| `SASL: ... client password must be a string` | `DB_PASSWORD` di `backend\.env` belum diisi (langkah 3) |
| `password authentication failed for user "postgres"` | Password di `DB_PASSWORD` salah |
| `database "kosan_mantan_pos" already exists` saat `db:setup` | Database sudah ada. Pakai `npm --prefix backend run db:reset` |
| `'python' is not recognized` atau malah membuka Microsoft Store | Python belum masuk PATH. Pasang ulang Python dengan mencentang *Add python.exe to PATH*, atau ganti `python` dengan `py` |
| Halaman Forecasting menampilkan "Service analitik tidak aktif" | Langkah 2 bagian analitik belum dijalankan. Selesaikan, lalu jalankan ulang `npm run dev` |
| `'concurrently' is not recognized` | Jalankan ulang `npm run install:all` dari folder utama |
| `EADDRINUSE` / port 3000 atau 5173 sudah dipakai | Masih ada `npm run dev` lain yang berjalan, misalnya dari repo lama. Tutup terminal itu dulu |
| Setelah `git pull`, halaman admin error | Ada perubahan tabel. Jalankan `npm --prefix backend run db:migrate` (data tidak terhapus), lalu jalankan ulang `npm run dev` |
| Setelah `git pull`, menu masih yang lama | Jalankan `npm --prefix backend run db:reset` |
| Data transaksi atau prediksi terlihat sudah lama | Jalankan `npm --prefix backend run db:reset` |

## 9. Kalau mau mengubah kode

Jangan push langsung ke `main`. Buat branch baru, push branch itu, lalu buka Pull Request di GitHub supaya bisa dicek bersama sebelum digabung:

```powershell
git checkout -b perbaikan/nama-perubahan
```

Penjelasan teknis lain (daftar endpoint, konfigurasi, pengujian) ada di [`README.md`](README.md).
