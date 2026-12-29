import { useEffect, useState } from "react";
import { History } from "lucide-react";
import Card from "../../components/internal/Card";
import EmptyState from "../../components/internal/EmptyState";
import api, { pesanError } from "../../utils/axios";
import { LABEL_ROLE } from "../../utils/auth";
import { formatWaktu } from "../../utils/format";

// Tab riwayat di halaman Kelola Pengguna: 50 perubahan role terakhir.
export default function RiwayatRole() {
  const [riwayat, setRiwayat] = useState(null);
  const [gagal, setGagal] = useState("");

  useEffect(() => {
    let aktif = true;
    api
      .get("/riwayat-role")
      .then(({ data }) => aktif && setRiwayat(data))
      .catch((e) => aktif && setGagal(pesanError(e, "Riwayat gagal dimuat")));
    return () => {
      aktif = false;
    };
  }, []);

  return (
    <Card icon={History} title="Riwayat Perubahan Role" subtitle="Tercatat siapa yang mengubah dan kapan">
      {gagal && <p className="py-10 text-center text-sm text-kmc-danger">{gagal}</p>}
      {!riwayat && !gagal && <p className="py-10 text-center text-sm text-kmc-muted2">Memuat riwayat...</p>}
      {riwayat?.length === 0 && (
        <EmptyState icon={History} title="Belum ada perubahan role">
          Perubahan lewat tombol Ubah Role di daftar pengguna muncul di sini.
        </EmptyState>
      )}
      {riwayat?.length > 0 && (
        <ul className="divide-y divide-kmc-border">
          {riwayat.map((r) => (
            <li key={r.id_riwayat_role} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="text-kmc-muted">
                <span className="font-semibold text-white">{r.namaPengguna}</span>: {LABEL_ROLE[r.role_lama] || r.role_lama} →{" "}
                <span className="font-semibold text-kmc-acc">{LABEL_ROLE[r.role_baru] || r.role_baru}</span>
              </p>
              <p className="text-xs text-kmc-muted2">
                oleh {r.diubahOleh || "-"} · {formatWaktu(r.waktu)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
