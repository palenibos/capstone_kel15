import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Printer, ReceiptText, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import Badge from "../../components/internal/Badge";
import Button from "../../components/internal/Button";
import Card from "../../components/internal/Card";
import Tabs from "../../components/internal/Tabs";
import StrukModal from "../../components/kasir/StrukModal";
import api, { pesanError } from "../../utils/axios";
import { formatRupiah } from "../../utils/format";
import { LABEL_METODE, STATUS_BERIKUT, STATUS_PESANAN } from "../../utils/statusPesanan";

const jam = (w) => new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(w));
const hariIniWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const geserHari = (t, n) => {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const formatJudulTanggal = (t) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${t}T00:00:00Z`));
const FILTER = ["semua", ...Object.keys(STATUS_PESANAN)];

export default function Transaksi() {
  const [tanggal, setTanggal] = useState(hariIniWib);
  const [daftar, setDaftar] = useState([]);
  const [filter, setFilter] = useState("semua");
  const [struk, setStruk] = useState(null);
  const [sibuk, setSibuk] = useState(null);

  const hariIni = hariIniWib();
  const diHariIni = tanggal === hariIni;
  const pindahTanggal = (t) => setTanggal(t > hariIni ? hariIni : t);

  const ambil = useCallback(() => api.get("/pos/transaksi", { params: { tanggal } }).then(({ data }) => data), [tanggal]);
  const muat = useCallback(async () => {
    try {
      setDaftar(await ambil());
    } catch (e) {
      toast.error(pesanError(e, "Transaksi gagal dimuat"));
    }
  }, [ambil]);

  useEffect(() => {
    let aktif = true;
    const isi = () => ambil().then((d) => aktif && setDaftar(d)).catch(() => {});
    isi();
    const timer = diHariIni ? setInterval(isi, 20000) : null;
    return () => {
      aktif = false;
      if (timer) clearInterval(timer);
    };
  }, [ambil, diHariIni]);

  const jumlah = useMemo(() => Object.fromEntries(FILTER.map((f) => [f, f === "semua" ? daftar.length : daftar.filter((t) => t.status_pesanan === f).length])), [daftar]);
  const tampil = filter === "semua" ? daftar : daftar.filter((t) => t.status_pesanan === filter);

  const ubahStatus = async (t, status) => {
    setSibuk(t.id_transaksi);
    try {
      await api.patch(`/pos/transaksi/${t.id_transaksi}/status`, { status });
      toast.success(`${t.no_transaksi}: ${STATUS_PESANAN[status].label}`);
      await muat();
    } catch (e) {
      toast.error(pesanError(e, "Status gagal diubah"));
    } finally {
      setSibuk(null);
    }
  };

  return (
    <Card
      icon={ReceiptText}
      title={diHariIni ? "Transaksi Hari Ini" : `Transaksi ${formatJudulTanggal(tanggal)}`}
      subtitle={diHariIni ? "Diperbarui otomatis setiap 20 detik" : "Menampilkan riwayat transaksi pada tanggal yang dipilih"}
      action={
        <Button variant="outline" icon={RefreshCw} onClick={muat}>
          Muat ulang
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-kmc-border bg-kmc-bg2/40 p-2.5">
        <Button variant="outline" icon={ChevronLeft} className="px-2 py-1.5" aria-label="Hari sebelumnya" onClick={() => pindahTanggal(geserHari(tanggal, -1))} />
        <p className="min-w-36 flex-1 text-center text-sm font-semibold text-white sm:flex-none">{formatJudulTanggal(tanggal)}</p>
        <Button variant="outline" icon={ChevronRight} className="px-2 py-1.5" aria-label="Hari berikutnya" disabled={diHariIni} onClick={() => pindahTanggal(geserHari(tanggal, 1))} />
        {!diHariIni && (
          <Button variant="ghost" className="px-2.5 py-1.5 text-xs" onClick={() => setTanggal(hariIni)}>
            Hari ini
          </Button>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-kmc-muted" title="Pilih tanggal transaksi">
          <CalendarDays size={16} className="text-kmc-acc" />
          <span className="sr-only">Pilih tanggal</span>
          <input
            type="date"
            value={tanggal}
            max={hariIni}
            onChange={(e) => e.target.value && pindahTanggal(e.target.value)}
            className="rounded-xl border border-kmc-border bg-kmc-bg2/60 px-3 py-1.5 text-sm text-white [color-scheme:dark] outline-none focus:border-kmc-acc"
          />
        </label>
      </div>
      <div className="mb-4">
        <Tabs value={filter} onChange={setFilter} items={FILTER.map((f) => ({ value: f, label: f === "semua" ? "Semua" : STATUS_PESANAN[f].label, count: jumlah[f] }))} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-kmc-border">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-kmc-surface2/70 text-xs text-kmc-muted2 uppercase">
            <tr>
              <th className="px-3 py-3 font-semibold">No</th>
              <th className="px-3 py-3 font-semibold">Waktu</th>
              <th className="px-3 py-3 font-semibold">Pesanan</th>
              <th className="px-3 py-3 text-right font-semibold">Total</th>
              <th className="px-3 py-3 font-semibold">Metode</th>
              <th className="px-3 py-3 font-semibold">Status</th>
              <th className="px-3 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-kmc-border">
            {tampil.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-kmc-muted2">
                  Belum ada transaksi pada tanggal ini.
                </td>
              </tr>
            )}
            {tampil.map((t) => {
              const s = STATUS_PESANAN[t.status_pesanan];
              const berikut = STATUS_BERIKUT[t.status_pesanan];
              return (
                <tr key={t.id_transaksi}>
                  <td className="px-3 py-3 font-semibold whitespace-nowrap text-kmc-acc">{t.no_transaksi}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-kmc-muted tabular-nums">{jam(t.tanggal_waktu)}</td>
                  <td className="max-w-[180px] px-3 py-3 text-xs text-kmc-muted">{t.items.map((i) => `${i.jumlah}× ${i.nama}`).join(", ")}</td>
                  <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">{formatRupiah(t.total)}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-kmc-muted">{LABEL_METODE[t.pembayaran.metode_pembayaran]}</td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <Badge variant={s.varian}>{s.label}</Badge>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap justify-end gap-1">
                      {berikut && (
                        <Button variant="outline" className="whitespace-nowrap px-2 py-1.5 text-xs" disabled={sibuk === t.id_transaksi} onClick={() => ubahStatus(t, berikut)}>
                          {STATUS_PESANAN[berikut].label}
                        </Button>
                      )}
                      <Button variant="ghost" icon={Printer} className="px-2 py-1.5 text-xs" onClick={() => setStruk(t.id_transaksi)} aria-label={`Cetak struk ${t.no_transaksi}`}>
                        Struk
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {struk && <StrukModal idTransaksi={struk} onTutup={() => setStruk(null)} />}
    </Card>
  );
}
