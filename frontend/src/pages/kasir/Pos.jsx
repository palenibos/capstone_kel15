import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, ShoppingCart, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "../../components/internal/Button";
import Modal from "../../components/internal/Modal";
import Tabs from "../../components/internal/Tabs";
import FotoMenu from "../../components/kasir/FotoMenu";
import Stepper from "../../components/kasir/Stepper";
import ModalBayar from "../../components/kasir/ModalBayar";
import StrukModal from "../../components/kasir/StrukModal";
import api, { pesanError } from "../../utils/axios";
import { formatRupiah } from "../../utils/format";

const JENIS = [
  { value: "dine_in", label: "Makan di Tempat" },
  { value: "take_away", label: "Bawa Pulang" },
];

function hitung(items) {
  const subtotal = items.reduce((s, i) => s + i.price * i.jumlah, 0);
  const pajak = Math.round(0.1 * subtotal);
  return { subtotal, pajak, total: subtotal + pajak };
}

export default function Pos() {
  const [menu, setMenu] = useState([]);
  const [kategori, setKategori] = useState("Semua");
  const [cari, setCari] = useState("");
  const [pesanan, setPesanan] = useState([]); // { id_menu, name, price, imgUrl, jumlah, catatan_item }
  const [jenis, setJenis] = useState("dine_in");
  const [bayar, setBayar] = useState(false);
  const [berhasil, setBerhasil] = useState(null); // transaksi terakhir
  const [struk, setStruk] = useState(null);

  const ambilMenu = useCallback(
    () =>
      api
        .get("/menu")
        .then(({ data }) => setMenu(data))
        .catch((e) => toast.error(pesanError(e, "Menu gagal dimuat"))),
    []
  );

  useEffect(() => {
    ambilMenu();
  }, [ambilMenu]);

  const daftarKategori = useMemo(() => ["Semua", ...new Set(menu.map((m) => m.Category?.name).filter(Boolean))], [menu]);
  const tampil = useMemo(() => {
    const kata = cari.trim().toLowerCase();
    return menu.filter((m) => (kategori === "Semua" || m.Category?.name === kategori) && (!kata || m.name.toLowerCase().includes(kata)));
  }, [menu, kategori, cari]);

  const maksMenu = (id) => {
    const m = menu.find((x) => x.id === id);
    return Math.min(20, m?.sisa_porsi ?? 20);
  };
  const tambah = (m) => {
    if (!m.isAvailable) return;
    const ada = pesanan.find((i) => i.id_menu === m.id);
    const maks = maksMenu(m.id);
    if ((ada?.jumlah || 0) >= maks) return toast.error(maks < 20 ? `${m.name} hanya tersisa ${maks} porsi` : "Maksimal 20 porsi per menu");
    setPesanan((p) =>
      ada
        ? p.map((i) => (i.id_menu === m.id ? { ...i, jumlah: i.jumlah + 1 } : i))
        : [...p, { id_menu: m.id, name: m.name, price: m.price, imgUrl: m.imgUrl, jumlah: 1, catatan_item: "" }]
    );
  };
  const ubah = (id, perubahan) => setPesanan((p) => p.map((i) => (i.id_menu === id ? { ...i, ...perubahan } : i)).filter((i) => i.jumlah > 0));
  const { subtotal, pajak, total } = hitung(pesanan);

  const kirim = async (pembayaran) => {
    try {
      const { data } = await api.post("/pos/transaksi", {
        jenis_pesanan: jenis,
        items: pesanan.map((i) => ({ id_menu: i.id_menu, jumlah: i.jumlah, catatan_item: i.catatan_item })),
        pembayaran,
      });
      setPesanan([]);
      setBayar(false);
      setBerhasil(data);
      ambilMenu();
      return null;
    } catch (e) {
      return pesanError(e, "Pembayaran gagal");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="space-y-3">
          <label className="relative block">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-kmc-muted2" />
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari menu"
              aria-label="Cari menu"
              className="w-full rounded-xl border border-kmc-border bg-kmc-bg2/60 py-2.5 pr-3 pl-9 text-sm text-white outline-none focus:border-kmc-acc"
            />
          </label>
          <Tabs value={kategori} onChange={setKategori} items={daftarKategori.map((k) => ({ value: k, label: k }))} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {tampil.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => tambah(m)}
                disabled={!m.isAvailable}
                aria-label={`Tambah ${m.name}`}
                className="overflow-hidden rounded-2xl border border-kmc-border bg-kmc-surface/80 text-left transition hover:border-kmc-acc disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <div className="relative">
                  <FotoMenu src={m.imgUrl} alt={m.name} className="aspect-[4/3] w-full" />
                  {!m.isAvailable && <span className="absolute top-2 left-2 rounded-full bg-kmc-danger px-2 py-0.5 text-[10px] font-bold">Habis</span>}
                  {m.isAvailable && m.sisa_porsi !== null && m.sisa_porsi <= 5 && (
                    <span className="absolute top-2 left-2 rounded-full bg-kmc-acc px-2 py-0.5 text-[10px] font-bold text-kmc-on">Sisa {m.sisa_porsi}</span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-semibold">{m.name}</p>
                  <p className="text-sm text-kmc-acc">{formatRupiah(m.price)}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <aside className="flex flex-col rounded-2xl border border-kmc-border bg-kmc-surface/80 p-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)]">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShoppingCart size={18} className="text-kmc-acc" /> Pesanan Aktif
          </h2>
          <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
            {pesanan.length === 0 ? (
              <p className="py-10 text-center text-sm text-kmc-muted2">Klik menu di kiri untuk menambahkan.</p>
            ) : (
              pesanan.map((i) => (
                <div key={i.id_menu} className="rounded-xl bg-white/5 p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{i.name}</p>
                      <p className="text-xs text-kmc-muted2">{formatRupiah(i.price)}</p>
                    </div>
                    <button type="button" onClick={() => ubah(i.id_menu, { jumlah: 0 })} aria-label={`Hapus ${i.name}`} className="p-1 text-kmc-muted2 hover:text-kmc-danger cursor-pointer">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      value={i.catatan_item}
                      onChange={(e) => ubah(i.id_menu, { catatan_item: e.target.value })}
                      placeholder="Catatan (dingin, less sugar)"
                      aria-label={`Catatan ${i.name}`}
                      className="min-w-0 flex-1 rounded-lg border border-kmc-border bg-kmc-bg2/60 px-2.5 py-1.5 text-xs text-white outline-none focus:border-kmc-acc"
                    />
                    <Stepper nilai={i.jumlah} min={0} max={maksMenu(i.id_menu)} onUbah={(n) => ubah(i.id_menu, { jumlah: Math.min(n, maksMenu(i.id_menu)) })} label={i.name} />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 space-y-3 border-t border-kmc-border pt-3">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Jenis pesanan">
              {JENIS.map((j) => (
                <button
                  key={j.value}
                  type="button"
                  role="radio"
                  aria-checked={jenis === j.value}
                  onClick={() => setJenis(j.value)}
                  className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${jenis === j.value ? "border-kmc-acc bg-kmc-acc text-kmc-on" : "border-kmc-border text-kmc-muted"}`}
                >
                  {j.label}
                </button>
              ))}
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-kmc-muted">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between text-kmc-muted">
                <span>PBJT 10%</span>
                <span>{formatRupiah(pajak)}</span>
              </div>
              <div className="flex justify-between text-base font-bold">
                <span>Total</span>
                <span className="text-kmc-acc">{formatRupiah(total)}</span>
              </div>
            </div>
            <Button className="w-full py-3" disabled={pesanan.length === 0} onClick={() => setBayar(true)}>
              Proses Pembayaran
            </Button>
          </div>
        </aside>
      </div>

      {bayar && <ModalBayar total={total} onBatal={() => setBayar(false)} onKonfirmasi={kirim} />}

      <Modal
        open={!!berhasil}
        title="Pembayaran berhasil"
        subtitle={berhasil ? `${berhasil.no_transaksi} · status Diproses` : ""}
        onClose={() => setBerhasil(null)}
        width="max-w-sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setBerhasil(null)}>
              Pesanan Baru
            </Button>
            <Button
              onClick={() => {
                setStruk(berhasil.id_transaksi);
                setBerhasil(null);
              }}
            >
              Cetak Struk
            </Button>
          </>
        }
      >
        {berhasil && (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-kmc-muted">Total</span>
              <span className="font-bold">{formatRupiah(berhasil.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-kmc-muted">Dibayar</span>
              <span>{formatRupiah(berhasil.pembayaran.nominal_bayar)}</span>
            </div>
            <div className="flex justify-between text-base">
              <span className="text-kmc-muted">Kembalian</span>
              <span className="font-bold text-kmc-success">{formatRupiah(berhasil.pembayaran.kembalian)}</span>
            </div>
          </div>
        )}
      </Modal>

      {struk && <StrukModal idTransaksi={struk} onTutup={() => setStruk(null)} />}
    </div>
  );
}
