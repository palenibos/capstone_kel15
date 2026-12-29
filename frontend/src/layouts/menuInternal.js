import { ChartLine, ClipboardList, FileChartColumn, LayoutDashboard, Package, ReceiptText, Store, Users } from "lucide-react";

// Menu sidebar per role. `label`/`sub` juga dipakai topbar.
export const MENU_INTERNAL = {
  admin: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, sub: "Ringkasan penjualan dan stok" },
    { to: "/admin/laporan", label: "Laporan Transaksi", icon: FileChartColumn, sub: "Laporan harian, mingguan, bulanan" },
    { to: "/admin/stok", label: "Stok Bahan", icon: Package, sub: "Pantau dan catat stok bahan baku" },
    { to: "/admin/forecasting", label: "Forecasting", icon: ChartLine, sub: "Perkiraan penjualan, menu laku, dan kebutuhan bahan" },
    { to: "/admin/pengguna", label: "Kelola Pengguna", icon: Users, sub: "Akun dan role pengguna" },
  ],
  kasir: [
    { to: "/kasir", label: "POS", icon: Store, sub: "Buat pesanan dan proses pembayaran" },
    { to: "/kasir/transaksi", label: "Transaksi", icon: ReceiptText, sub: "Transaksi per tanggal" },
  ],
  staff_operasional: [{ to: "/staff/lapor-stok", label: "Lapor Stok", icon: ClipboardList, sub: "Laporkan sisa stok bahan baku" }],
};
