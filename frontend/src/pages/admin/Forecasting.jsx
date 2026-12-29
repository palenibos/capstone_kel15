import { useEffect, useState } from "react";
import { BrainCircuit, ChartLine, Gauge, Package, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import toast from "react-hot-toast";
import Badge from "../../components/internal/Badge";
import Button from "../../components/internal/Button";
import Card from "../../components/internal/Card";
import EmptyState from "../../components/internal/EmptyState";
import Tabs from "../../components/internal/Tabs";
import LineChart from "../../components/charts/LineChart";
import api, { pesanError } from "../../utils/axios";
import { formatAngka, formatJutaan, formatRupiah, formatTanggalPendek, formatWaktu } from "../../utils/format";

const MODEL = {
  prediksi_menu: { judul: "Prediksi menu", satuan: "total porsi 7 hari per menu", format: formatAngka },
  forecast_transaksi: { judul: "Forecasting transaksi", satuan: "transaksi per hari", format: formatAngka },
  forecast_pendapatan: { judul: "Forecasting pendapatan", satuan: "rupiah per hari", format: formatRupiah },
};
// Kriteria MAPE menurut Lewis (1982).
const kriteriaMape = (m) =>
  m == null ? null : m < 10 ? ["Sangat baik", "success"] : m < 20 ? ["Baik", "success"] : m <= 50 ? ["Cukup", "warning"] : ["Kurang akurat", "danger"];

function EvaluasiModel({ evaluasi }) {
  if (evaluasi.items.length === 0)
    return (
      <EmptyState icon={Gauge} title="Belum ada evaluasi model">
        Tekan Perbarui untuk melatih model. MAE, RMSE, dan MAPE dari data uji muncul di sini.
      </EmptyState>
    );
  const { data_mulai, data_selesai } = evaluasi.items[0];
  return (
    <>
      <div className="grid gap-3 md:grid-cols-3">
        {evaluasi.items.map((e) => {
          const m = MODEL[e.model] || { judul: e.model, satuan: "", format: formatAngka };
          const kriteria = kriteriaMape(e.mape);
          return (
            <div key={e.model} className="rounded-xl border border-kmc-border bg-white/[0.03] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">{m.judul}</p>
                  <p className="text-xs text-kmc-muted2">
                    {e.algoritma}
                    {m.satuan && ` · galat dalam ${m.satuan}`}
                  </p>
                </div>
                {kriteria && <Badge variant={kriteria[1]}>{kriteria[0]}</Badge>}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-kmc-muted2">MAE</dt>
                  <dd className="font-bold break-words">{m.format(e.mae)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-kmc-muted2">RMSE</dt>
                  <dd className="font-bold break-words">{m.format(e.rmse)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-kmc-muted2">MAPE</dt>
                  <dd className="font-bold text-kmc-acc">{e.mape == null ? "–" : `${formatAngka(e.mape)}%`}</dd>
                </div>
              </dl>
              {e.mape_pembanding != null && (() => {
                const selisih = e.mape == null ? null : Math.round((e.mape_pembanding - e.mape) * 100) / 100;
                return (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-kmc-border/70 bg-kmc-bg2/50 px-2.5 py-1.5 text-xs">
                    <span className="text-kmc-muted2">
                      Pembanding (baseline): <span className="font-semibold text-white">{formatAngka(e.mape_pembanding)}%</span>
                    </span>
                    {selisih != null && selisih > 0 && (
                      <span className="font-semibold text-kmc-success">galat {formatAngka(selisih)} poin lebih kecil</span>
                    )}
                    {selisih != null && selisih <= 0 && (
                      <span className="font-semibold text-kmc-danger">galat {formatAngka(Math.abs(selisih))} poin lebih besar</span>
                    )}
                  </div>
                );
              })()}
              <p className="mt-3 text-xs text-kmc-muted2">
                Latih {e.jumlah_latih} hari · uji {e.jumlah_uji} hari
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-kmc-muted2">
        Data {formatTanggalPendek(data_mulai)} – {formatTanggalPendek(data_selesai)}, dibagi 80% latih dan 20% uji berdasarkan waktu. Pembanding = rata-rata sederhana 28 hari sebelumnya. Kriteria MAPE:
        di bawah 10% sangat baik, 10–20% baik, 20–50% cukup (Lewis, 1982). · Diperbarui {formatWaktu(evaluasi.diperbarui)}
      </p>
    </>
  );
}

// Naik/turun dibanding penjualan sebelumnya. Kosong bila menu itu belum terjual, jadi tidak ada pembandingnya.
function Perubahan({ persen }) {
  if (persen == null) return null;
  const Ikon = persen > 0 ? TrendingUp : persen < 0 ? TrendingDown : null;
  return (
    <span className={`flex items-center gap-1 font-semibold ${persen > 0 ? "text-kmc-success" : persen < 0 ? "text-kmc-danger" : ""}`}>
      {Ikon && <Ikon size={14} />}
      {persen > 0 ? "+" : ""}
      {formatAngka(persen)}%
    </span>
  );
}

// Hasil model analitik: perkiraan penjualan, menu berpotensi laku, kebutuhan bahan, dan evaluasi modelnya.
export default function Forecasting() {
  const [data, setData] = useState(null);
  const [periode, setPeriode] = useState(7);
  const [versi, setVersi] = useState(0); // naik setelah model diperbarui agar data dimuat ulang
  const [memperbarui, setMemperbarui] = useState(false);
  const [gagal, setGagal] = useState("");

  useEffect(() => {
    let aktif = true;
    api
      .get("/forecasting")
      .then(({ data: d }) => {
        if (!aktif) return;
        setData(d);
        setGagal("");
      })
      .catch((e) => {
        if (!aktif) return;
        setGagal(pesanError(e, "Gagal memuat forecasting"));
        toast.error(pesanError(e, "Gagal memuat forecasting"));
      });
    return () => {
      aktif = false;
    };
  }, [versi]);

  const perbarui = async () => {
    setMemperbarui(true);
    const id = toast.loading("Melatih ulang model, biasanya kurang dari satu menit…");
    try {
      const { data: hasil } = await api.post("/analitik/perbarui");
      toast.success(hasil.message, { id });
      setVersi((v) => v + 1);
    } catch (e) {
      toast.error(pesanError(e, "Prediksi gagal diperbarui"), { id, duration: 6000 });
    } finally {
      setMemperbarui(false);
    }
  };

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
  if (!data) return <p className="py-16 text-center text-sm text-kmc-muted2">Memuat forecasting…</p>;

  const forecast = data.forecasting.slice(0, periode);
  const prediksi = data.prediksi_menu.items[0];
  const pembanding = data.prediksi_menu.pembanding;
  const maksPorsi = Math.max(...data.prediksi_menu.items.map((p) => p.perkiraan_porsi), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-kmc-muted2">Dihitung ulang otomatis setiap malam pukul 00.30, atau tekan Perbarui.</p>
        <Button
          variant="outline"
          icon={RefreshCw}
          className={`py-2 ${memperbarui ? "[&>svg]:animate-spin" : ""}`}
          disabled={memperbarui}
          title="Latih ulang model prediksi menu dan forecasting dengan data terbaru"
          onClick={perbarui}
        >
          {memperbarui ? "Memperbarui…" : "Perbarui"}
        </Button>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card
          className="flex flex-col xl:col-span-2"
          icon={ChartLine}
          title="Forecasting Penjualan"
          subtitle="Perkiraan pendapatan harian mulai hari ini"
          action={<Tabs value={periode} onChange={setPeriode} items={[7, 14, 30].map((n) => ({ value: n, label: `${n} hari` }))} />}
        >
          {forecast.length === 0 ? (
            <EmptyState icon={ChartLine} title="Belum ada hasil forecasting">
              Tekan Perbarui untuk menjalankan model. Grafik perkiraan pendapatan 30 hari ke depan muncul di sini.
            </EmptyState>
          ) : (
            <>
              <div className="my-auto">
                <LineChart
                  judul="Grafik perkiraan pendapatan"
                  format={formatJutaan}
                  data={forecast.map((f) => ({
                    label: formatTanggalPendek(f.tanggal),
                    nilai: f.perkiraan_pendapatan,
                    detail: (
                      <>
                        <p className="font-semibold">{formatTanggalPendek(f.tanggal)}</p>
                        <p>{formatRupiah(f.perkiraan_pendapatan)}</p>
                        <p className="text-kmc-muted2">± {f.perkiraan_transaksi} transaksi</p>
                      </>
                    ),
                  }))}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-xs text-kmc-muted2">Perkiraan transaksi</p>
                  <p className="font-bold">{formatAngka(forecast.reduce((s, f) => s + f.perkiraan_transaksi, 0))}</p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-xs text-kmc-muted2">Perkiraan pendapatan</p>
                  <p className="font-bold">{formatRupiah(forecast.reduce((s, f) => s + f.perkiraan_pendapatan, 0))}</p>
                </div>
              </div>
            </>
          )}
        </Card>

        <Card
          className="flex flex-col"
          icon={BrainCircuit}
          title="Prediksi Menu Berpotensi Laku"
          subtitle={prediksi ? `7 hari ke depan · ${formatTanggalPendek(prediksi.periode_mulai)} – ${formatTanggalPendek(prediksi.periode_selesai)}` : "7 hari ke depan"}
        >
          {data.prediksi_menu.items.length === 0 ? (
            <EmptyState icon={BrainCircuit} title="Belum ada prediksi">
              Tekan Perbarui untuk menjalankan model. Lima menu dengan perkiraan porsi terbanyak muncul di sini.
            </EmptyState>
          ) : (
            <>
              <ol className="flex flex-1 flex-col justify-between gap-3">
                {data.prediksi_menu.items.map((p, i) => (
                  <li key={p.id_menu}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate" title={p.name}>
                        <span className="mr-2 font-bold text-kmc-acc">#{i + 1}</span>
                        {p.name}
                      </span>
                      <span className="shrink-0 text-kmc-muted">± {formatAngka(p.perkiraan_porsi)} porsi</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
                      <div className="h-full rounded-full bg-gradient-to-r from-kmc-acc2 to-kmc-acc" style={{ width: `${(p.perkiraan_porsi / maksPorsi) * 100}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between gap-3 text-xs text-kmc-muted2">
                      <span>Sebelumnya {formatAngka(p.porsi_lalu)} porsi</span>
                      <Perubahan persen={p.persen} />
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-kmc-muted2">
                {pembanding && `Sebelumnya = penjualan 7 hari, ${formatTanggalPendek(pembanding.mulai)} – ${formatTanggalPendek(pembanding.selesai)}. `}
                Regresi Linear · diperbarui {formatWaktu(data.prediksi_menu.diperbarui)}
              </p>
            </>
          )}
        </Card>
      </div>

      <Card icon={Package} title="Perkiraan Kebutuhan Bahan Baku" subtitle="7 hari ke depan, dibanding stok saat ini">
        {data.kebutuhan_bahan.length === 0 ? (
          <EmptyState icon={Package} title="Belum ada perkiraan kebutuhan">
            Dihitung dari forecasting penjualan dikali resep tiap menu. Tekan Perbarui untuk menghitungnya.
          </EmptyState>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-kmc-muted2 uppercase">
              <tr>
                <th className="py-2 pr-3 font-semibold">Bahan</th>
                <th className="py-2 pr-3 text-right font-semibold">Kebutuhan</th>
                <th className="py-2 pr-3 text-right font-semibold">Stok</th>
                <th className="py-2 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-kmc-border">
              {data.kebutuhan_bahan.map((b) => (
                <tr key={b.id_bahan}>
                  <td className="py-2 pr-3">{b.nama_bahan}</td>
                  <td className="py-2 pr-3 text-right text-kmc-muted tabular-nums">
                    {formatAngka(b.kebutuhan)} {b.satuan}
                  </td>
                  <td className="py-2 pr-3 text-right text-kmc-muted tabular-nums">{formatAngka(b.stok_saat_ini)}</td>
                  <td className="py-2 text-right">
                    <Badge variant={b.status === "restok" ? "danger" : "success"}>{b.status === "restok" ? "Restok" : "Cukup"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card icon={Gauge} title="Evaluasi Model" subtitle="Galat prediksi pada data uji (MAE, RMSE, MAPE)">
        <EvaluasiModel evaluasi={data.evaluasi_model} />
      </Card>
    </div>
  );
}
