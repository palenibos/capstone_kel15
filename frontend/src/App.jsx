import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { Toaster } from "react-hot-toast"
import InternalLayout from "./layouts/InternalLayout"
import RequireRole from "./components/RequireRole"
import LoginPage from "./pages/LoginPage"
import Dashboard from "./pages/admin/Dashboard"
import LaporanTransaksi from "./pages/admin/LaporanTransaksi"
import StokBahan from "./pages/admin/StokBahan"
import Forecasting from "./pages/admin/Forecasting"
import KelolaPengguna from "./pages/admin/KelolaPengguna"
import Pos from "./pages/kasir/Pos"
import TransaksiKasir from "./pages/kasir/Transaksi"
import LaporStok from "./pages/staff/LaporStok"

const internal = (roles) => (
  <RequireRole roles={roles}>
    <InternalLayout />
  </RequireRole>
)

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        toastOptions={{ style: { background: "#3A0B0D", color: "#fff", border: "1px solid rgba(122,42,42,0.6)", fontFamily: "Poppins, sans-serif" } }}
      />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Admin */}
        <Route path="/admin" element={internal(["admin"])}>
          <Route index element={<Dashboard />} />
          <Route path="laporan" element={<LaporanTransaksi />} />
          <Route path="stok" element={<StokBahan />} />
          <Route path="forecasting" element={<Forecasting />} />
          <Route path="pengguna" element={<KelolaPengguna />} />
          {/* Alamat lama: hak akses kini bagian dari Kelola Pengguna */}
          <Route path="hak-akses" element={<Navigate to="/admin/pengguna" replace />} />
        </Route>

        {/* Kasir */}
        <Route path="/kasir" element={internal(["kasir"])}>
          <Route index element={<Pos />} />
          <Route path="transaksi" element={<TransaksiKasir />} />
        </Route>

        {/* Staff operasional */}
        <Route path="/staff" element={internal(["staff_operasional"])}>
          <Route index element={<Navigate to="lapor-stok" replace />} />
          <Route path="lapor-stok" element={<LaporStok />} />
        </Route>

        {/* Selain itu ke halaman login; pengguna yang sudah masuk diteruskan ke beranda role-nya */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
