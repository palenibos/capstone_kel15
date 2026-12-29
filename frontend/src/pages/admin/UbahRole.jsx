import { useState } from "react";
import { ShieldCheck, Store, Wrench } from "lucide-react";
import Badge from "../../components/internal/Badge";
import Button from "../../components/internal/Button";
import Modal from "../../components/internal/Modal";
import { LABEL_ROLE } from "../../utils/auth";

const AKSES = [
  { role: "admin", icon: ShieldCheck, akses: ["Dashboard & laporan transaksi", "Stok bahan baku", "Forecasting", "Kelola pengguna & role"] },
  { role: "kasir", icon: Store, akses: ["POS (buat pesanan & pembayaran)", "Transaksi & cetak struk"] },
  { role: "staff_operasional", icon: Wrench, akses: ["Lapor stok bahan baku"] },
];

// Modal ganti role: pilih role baru, lalu konfirmasi. Setiap perubahan tercatat di riwayat.
export default function UbahRole({ pengguna, menyimpan, onBatal, onSimpan }) {
  const [role, setRole] = useState(pengguna.role);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const nama = pengguna.fullName || pengguna.username;

  if (konfirmasi)
    return (
      <Modal
        open
        title="Konfirmasi perubahan role"
        onClose={() => setKonfirmasi(false)}
        width="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setKonfirmasi(false)}>
              Kembali
            </Button>
            <Button onClick={() => onSimpan(role)} disabled={menyimpan}>
              {menyimpan ? "Menyimpan..." : "Ya, simpan"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-kmc-muted">
          Role <span className="font-semibold text-white">{nama}</span> akan diubah dari <span className="font-semibold text-white">{LABEL_ROLE[pengguna.role]}</span> menjadi{" "}
          <span className="font-semibold text-kmc-acc">{LABEL_ROLE[role]}</span>. Perubahan langsung berlaku dan dicatat di riwayat.
        </p>
      </Modal>
    );

  return (
    <Modal
      open
      title={`Ubah role ${nama}`}
      subtitle="Role menentukan menu yang bisa dibuka akun ini"
      onClose={onBatal}
      footer={
        <>
          <Button variant="outline" onClick={onBatal}>
            Batal
          </Button>
          <Button disabled={role === pengguna.role} onClick={() => setKonfirmasi(true)}>
            Lanjutkan
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {AKSES.map((a) => {
          const dipilih = role === a.role;
          return (
            <button
              key={a.role}
              type="button"
              onClick={() => setRole(a.role)}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${dipilih ? "border-kmc-acc bg-kmc-acc/10" : "border-kmc-border hover:bg-kmc-surface2"}`}
              aria-pressed={dipilih}
            >
              <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${dipilih ? "bg-kmc-acc text-kmc-on" : "bg-kmc-surface2 text-kmc-acc"}`}>
                <a.icon size={18} />
              </span>
              <span>
                <span className="flex items-center gap-2 font-semibold text-white">
                  {LABEL_ROLE[a.role]}
                  {pengguna.role === a.role && <Badge>Saat ini</Badge>}
                </span>
                <span className="mt-0.5 block text-xs text-kmc-muted2">{a.akses.join(" · ")}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
