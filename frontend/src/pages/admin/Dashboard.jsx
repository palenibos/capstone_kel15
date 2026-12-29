import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CalendarDays, ChartColumn, Package, Receipt, RefreshCw, Trophy, Wallet } from "lucide-react";
import toast from "react-hot-toast";
import Badge from "../../components/internal/Badge";
import Button from "../../components/internal/Button";
import Card from "../../components/internal/Card";
import StatCard from "../../components/internal/StatCard";
import BarChart from "../../components/charts/BarChart";
import api, { pesanError } from "../../utils/axios";
import { formatAngka, formatJutaan, formatRupiah, formatTanggalPendek } from "../../utils/format";

const hariPendek = (t) => new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: "UTC" }).format(new Date(`${t}T00:00:00Z`));
const hariIniWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

export default function Dashboard() {
  const [tanggal, setTanggal] = useState(hariIniWib);
  const [data, setData] = useState(null);
  const [stokAlert, setStokAlert] = useState([]);
  const [versi, setVersi] = useState(0); // naik saat "Coba lagi" ditekan agar data dimuat ulang
  const [gagal, setGagal] = useState("");

  useEffect(() => {
    let aktif = true;
    Promise.all([
      api.get("/dashboard", { params: { tanggal } }),
      api.get("/notifikasi/stok").catch(() => ({ data: [] })),
    ])
      .then(([{ data: d }, { data: s }]) => {
        if (!aktif) return;
        setData(d);
        setStokAlert(Array.isArray(s) ? s : []);
        setGagal("");
      })
      .catch((e) => {
        if (!aktif) return;
        setGagal(pesanError(e, "Gagal memuat dashboard"));
        toast.error(pesanError(e, "Gagal memuat dashboard"));
      });
    return () => {
      aktif = false;
    };
  }, [tanggal, versi]);

  if (!data && gagal)
    return (
      <div className="space-y-3 py-16 text-center">
        <p className="text-sm text-kmc-danger">{gagal}</p>
        <Button
          variant="outline"
          icon={RefreshCw}
          onClick={() => {
            setGagal("");
            setVersi((v) => v + 1);
          }}
        >
          Coba lagi
        </Button>
      </div>
    );
  if (!data) return <p className="py-16 text-center text-sm text-kmc-muted2">Memuat dashboard…</p>;

  const r = data.ringkasan;
  const maksTerlaris = Math.max(...data.menu_terlaris.map((m) => m.terjual), 1);

  return (
    <div className="space-y-5">
      <label className="flex items-center justify-end gap-2 text-sm text-kmc-muted">
        <CalendarDays size={16} className="text-kmc-acc" />
        Tanggal
        <input
          type="date"
          value={tanggal}
          max={hariIniWib()}
          onChange={(e) => e.target.value && setTanggal(e.target.value)}
          className="rounded-xl border border-kmc-border bg-kmc-bg2/60 px-3 py-2 text-sm text-white [color-scheme:dark] outline-none focus:border-kmc-acc"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Pendapatan" nilai={formatRupiah(r.pendapatan.nilai)} persen={r.pendapatan.persen} />
        <StatCard icon={Receipt} label="Jumlah Transaksi" nilai={formatAngka(r.transaksi.nilai)} persen={r.transaksi.persen} />
        <StatCard icon={ChartColumn} label="Rata-rata per Transaksi" nilai={formatRupiah(r.rata_rata.nilai)} persen={r.rata_rata.persen} />
        <StatCard icon={Package} label="Bahan Perlu Restok" nilai={`${r.bahan_perlu_restok} bahan`} catatan="Di batas minimum atau habis" />
      </div>

      {stokAlert.length > 0 && (() => {
        const jumlahHabis = stokAlert.filter((b) => b.status === "habis").length;
        const jumlahMenipis = stokAlert.filter((b) => b.status === "menipis").length;
        return (
          <section className="flex flex-col gap-3 rounded-2xl border border-kmc-danger/45 bg-kmc-danger/10 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-kmc-danger/20 text-kmc-danger">
                <AlertTriangle size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">
                  Peringatan Stok Minimum ({stokAlert.length} bahan perlu perhatian)
                </p>
                <p className="text-xs text-kmc-muted">
                  {jumlahHabis > 0 && <span className="font-semibold text-kmc-danger">{jumlahHabis} habis</span>}
                  {jumlahHabis > 0 && jumlahMenipis > 0 && " · "}
                  {jumlahMenipis > 0 && <span className="font-semibold text-kmc-acc">{jumlahMenipis} menipis</span>}
                  {" — "}segera restok bahan yang mencapai batas minimum.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {stokAlert.slice(0, 5).map((b) => (
                    <Badge key={b.id_bahan} variant={b.status === "habis" ? "danger" : "warning"}>
                      {b.nama_bahan}: {formatAngka(b.stok_saat_ini)} {b.satuan}
                    </Badge>
                  ))}
                  {stokAlert.length > 5 && <Badge variant="neutral">+{stokAlert.length - 5} lainnya</Badge>}
                </div>
              </div>
            </div>
            <Link
              to="/admin/stok"
              className="shrink-0 rounded-xl bg-kmc-acc px-4 py-2 text-center text-xs font-bold text-kmc-on transition hover:brightness-105"
            >
              Kelola Stok →
            </Link>
          </section>
        );
      })()}

      <div className="grid gap-5 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          icon={ChartColumn}
          title="Penjualan 7 Hari Terakhir"
          subtitle="Pendapatan per hari"
          action={
            <div className="flex items-center gap-3 text-xs text-kmc-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-kmc-red" /> Hari kerja
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-kmc-acc" /> Akhir pekan
              </span>
            </div>
          }
        >
          <BarChart
            judul="Grafik pendapatan 7 hari terakhir"
            format={formatJutaan}
            data={data.penjualan_7_hari.map((h) => ({
              label: hariPendek(h.tanggal),
              nilai: h.pendapatan,
              sorot: h.akhir_pekan,
              detail: (
                <>
                  <p className="font-semibold">{formatTanggalPendek(h.tanggal)}</p>
                  <p>{formatRupiah(h.pendapatan)}</p>
                  <p className="text-kmc-muted2">{h.transaksi} transaksi</p>
                </>
              ),
            }))}
          />
        </Card>

        <Card icon={Trophy} title="5 Menu Terlaris" subtitle="Bulan berjalan">
          <ol className="space-y-3.5">
            {data.menu_terlaris.map((m, i) => (
              <li key={m.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate">
                    <span className="mr-2 font-bold text-kmc-acc">{i + 1}</span>
                    {m.name}
                  </span>
                  <span className="shrink-0 text-xs text-kmc-muted2">{formatAngka(m.terjual)} terjual</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-gradient-to-r from-kmc-acc2 to-kmc-acc" style={{ width: `${(m.terjual / maksTerlaris) * 100}%` }} />
                </div>
                <p className="mt-1 text-right text-xs text-kmc-muted2">{formatRupiah(m.pendapatan)}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
