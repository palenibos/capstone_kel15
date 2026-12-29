export const STATUS_PESANAN = {
  diproses: { label: "Diproses", varian: "neutral" },
  siap_diambil: { label: "Siap diambil", varian: "success" },
  selesai: { label: "Selesai", varian: "success" },
};

// Status berikutnya yang boleh dipilih kasir.
export const STATUS_BERIKUT = { diproses: "siap_diambil", siap_diambil: "selesai" };

export const LABEL_METODE = { tunai: "Tunai", qris: "QRIS", debit: "Debit" };
export const LABEL_JENIS = { dine_in: "Makan di tempat", take_away: "Bawa pulang" };
