# Ruang Lingkup Sistem

SIM Operasional Kosan Mantan Coffee difokuskan pada tiga modul yang saling menyambung: **POS**, **inventory**, dan **forecasting**.

```
Kasir menjual (POS)
   → stok bahan berkurang otomatis lewat resep (inventory)
   → riwayat penjualan melatih model (forecasting)
   → perkiraan kebutuhan bahan dibanding stok saat ini → bahan yang perlu direstok (inventory)
```

## 1. Yang termasuk

| Modul | Fungsi |
|---|---|
| POS | Membuat pesanan makan di tempat atau bawa pulang, catatan per item, pembayaran tunai, QRIS, atau debit, PBJT 10%, cetak struk, daftar transaksi per tanggal, status pesanan (diproses → siap diambil → selesai) |
| Inventory | Data bahan baku, bahan masuk, riwayat stok, stok berkurang otomatis dari resep setiap penjualan, laporan sisa stok oleh staff, peringatan stok minimum |
| Forecasting | Prediksi menu berpotensi laku 7 hari (Regresi Linear), perkiraan transaksi dan pendapatan 30 hari (Random Forest), perkiraan kebutuhan bahan 7 hari dibanding stok, evaluasi model (MAE, RMSE, MAPE, dan pembanding) |
| Pendukung | Login, dashboard, laporan transaksi harian/mingguan/bulanan (CSV dan PDF), kelola pengguna dan role |

## 2. Yang tidak termasuk

- Pemesanan online dan website untuk customer
- Poin, voucher, dan reward
- Presensi, denda keterlambatan, dan jadwal shift karyawan
- Penanda event dan hari libur untuk forecasting
- Pembayaran online yang tersambung ke bank atau penyedia QRIS (kasir mencatat metode pembayarannya saja)
- Pembelian ke pemasok dan perhitungan laba rugi

Empat hal pertama pernah dibuat di versi awal project, lalu dikeluarkan agar pembahasan terpusat pada POS, inventory, dan forecasting sesuai masukan dosen penguji. Versi lengkapnya tersimpan di repo `capstone_project_kelompok15`.

## 3. Role

| Role | Halaman | Tugas |
|---|---|---|
| Admin | Dashboard, Laporan Transaksi, Stok Bahan, Forecasting, Kelola Pengguna | Memantau penjualan, mengelola stok dan akun, melihat perkiraan dan memperbarui model |
| Kasir | POS, Transaksi | Mencatat pesanan, menerima pembayaran, mencetak struk, mengubah status pesanan |
| Staff operasional | Lapor Stok | Melaporkan sisa stok sebenarnya |

Customer tidak memakai sistem ini. Pesanannya dicatat oleh kasir.

## 4. Alur utama

1. Kasir memilih menu dan memproses pembayaran. Dalam satu proses, sistem menyimpan transaksi, detail, dan pembayaran, lalu mengurangi stok tiap bahan sesuai resep. Bila stok satu bahan saja kurang, seluruh transaksi dibatalkan.
2. Bila stok sebuah bahan mencapai batas minimum, admin melihat peringatan di Dashboard dan ikon lonceng. Menu yang bahannya habis tidak bisa dipilih di POS.
3. Staff operasional menghitung stok sebenarnya dan melaporkannya. Selisihnya masuk ke riwayat stok.
4. Setiap malam (atau saat admin menekan Perbarui), service analitik melatih ulang model dari riwayat transaksi dan menyimpan prediksi, perkiraan kebutuhan bahan, serta hasil evaluasinya.
5. Admin melihat halaman Forecasting: bahan yang perkiraan kebutuhannya melebihi stok diberi tanda **Restok**.

## 5. Database (15 tabel)

| Kelompok | Tabel |
|---|---|
| Akun | `Users`, `karyawan`, `riwayat_role` |
| POS | `Categories`, `Cuisines` (menu), `transaksi`, `detail_transaksi`, `pembayaran` |
| Inventory | `bahan_baku`, `resep`, `riwayat_stok` |
| Forecasting | `prediksi_menu`, `hasil_forecasting`, `forecast_bahan`, `evaluasi_model` |

```mermaid
erDiagram
    Users ||--o| karyawan : "data karyawan"
    Users ||--o{ riwayat_role : "akun yang diubah"
    Users |o--o{ riwayat_role : "admin yang mengubah"
    Users |o--o{ riwayat_stok : "mencatat"
    Users |o--o{ Cuisines : "membuat"
    Categories ||--o{ Cuisines : "berisi"
    karyawan |o--o{ transaksi : "melayani (kasir)"
    transaksi ||--|{ detail_transaksi : "berisi"
    Cuisines ||--o{ detail_transaksi : "dijual"
    transaksi ||--|| pembayaran : "dibayar"
    Cuisines ||--o{ resep : "memakai"
    bahan_baku ||--o{ resep : "dipakai"
    bahan_baku ||--o{ riwayat_stok : "berubah"
    transaksi |o--o{ riwayat_stok : "mengurangi stok"
    Cuisines ||--o{ prediksi_menu : "diprediksi"
    hasil_forecasting ||--o{ forecast_bahan : "kebutuhan per hari"
    bahan_baku ||--o{ forecast_bahan : "dibutuhkan"

    Users {
        int id PK
        string username
        string fullName
        string email
        string password
        string role "admin, kasir, staff_operasional"
        boolean isActive
        string phoneNumber
        string address
    }
    karyawan {
        int id_karyawan PK
        int id_pengguna FK
        string jabatan
    }
    riwayat_role {
        int id_riwayat_role PK
        int id_pengguna FK
        string role_lama
        string role_baru
        int diubah_oleh FK
        datetime waktu
    }
    Categories {
        int id PK
        string name
    }
    Cuisines {
        int id PK
        string name
        string description
        int price
        string imgUrl
        boolean isAvailable
        int categoryId FK
        int authorId FK
    }
    transaksi {
        int id_transaksi PK
        string no_transaksi
        int id_karyawan FK
        datetime tanggal_waktu
        enum jenis_pesanan
        enum status_pesanan "diproses, siap_diambil, selesai"
        int subtotal
        int pajak_pbjt
        int total
        string catatan
    }
    detail_transaksi {
        int id_detail PK
        int id_transaksi FK
        int id_menu FK
        int jumlah
        int harga_satuan
        int subtotal
        string catatan_item
    }
    pembayaran {
        int id_pembayaran PK
        int id_transaksi FK
        enum metode_pembayaran "tunai, qris, debit"
        int nominal_bayar
        int kembalian
        string status_pembayaran
        datetime waktu_bayar
    }
    bahan_baku {
        int id_bahan PK
        string nama_bahan
        string kategori_bahan
        string satuan
        decimal stok_saat_ini
        decimal stok_minimum
        boolean status_aktif
    }
    resep {
        int id_resep PK
        int id_menu FK
        int id_bahan FK
        decimal jumlah_pakai
    }
    riwayat_stok {
        int id_riwayat_stok PK
        int id_bahan FK
        int id_transaksi FK
        enum jenis_perubahan "masuk, keluar, opname"
        decimal jumlah
        decimal stok_sebelum
        decimal stok_sesudah
        datetime waktu
        string keterangan
        int id_pengguna FK
    }
    prediksi_menu {
        int id_prediksi PK
        int id_menu FK
        date periode_mulai
        date periode_selesai
        int perkiraan_porsi
        datetime dibuat_pada
    }
    hasil_forecasting {
        int id_forecast PK
        date tanggal_prediksi
        int perkiraan_transaksi
        int perkiraan_pendapatan
        datetime dibuat_pada
    }
    forecast_bahan {
        int id_forecast_bahan PK
        int id_forecast FK
        int id_bahan FK
        decimal perkiraan_kebutuhan
    }
    evaluasi_model {
        int id_evaluasi PK
        string model
        string algoritma
        decimal mae
        decimal rmse
        decimal mape
        decimal mape_pembanding
        int jumlah_latih
        int jumlah_uji
        date data_mulai
        date data_selesai
        datetime dibuat_pada
    }
```

`evaluasi_model` tidak berelasi dengan tabel lain karena berisi ukuran galat tiap model, bukan data operasional. Kolom `createdAt` dan `updatedAt` ada di semua tabel dan tidak digambar.

## 6. Keterbatasan

- **Bukan transaksi asli kafe.** Kafe tidak mengizinkan data transaksinya disebarluaskan. Riwayat penjualan memakai dataset publik Coffee Shop Sales yang dipetakan ke menu kafe ([penjelasan](../backend/data/kaggle/README.md)).
- **Menu dan resep diisi lewat data awal.** Belum ada layar untuk mengubahnya. Takaran resep, stok awal, dan harga enam menu masih perkiraan ([daftarnya](SUMBER-FOTO-MENU.md)).
- **Forecasting tidak mengetahui hari libur, promo, atau acara khusus,** sehingga lonjakan di hari itu tidak terprediksi. Yang dipakai: hari, akhir pekan, tanggal, masa gajian, dan riwayat penjualan.
- **Keunggulan forecasting transaksi dan pendapatan sebagian besar berasal dari pola tanggal di dataset contoh,** belum tentu sama pada data asli kafe. Angkanya ada di [README analitik](../analytics/README.md#forecasting-penjualan-random-forest).
