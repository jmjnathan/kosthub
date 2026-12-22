/** Pilihan ikon (PrimeIcons) untuk fasilitas dan kategori komplain */
export const ICON_OPTIONS = [
  { value: "pi pi-wifi", label: "WiFi / Internet" },
  { value: "pi pi-sun", label: "AC / Pendingin" },
  { value: "pi pi-moon", label: "Kasur / Tidur" },
  { value: "pi pi-box", label: "Lemari / Penyimpanan" },
  { value: "pi pi-desktop", label: "Meja / Komputer" },
  { value: "pi pi-video", label: "TV" },
  { value: "pi pi-home", label: "Kamar / Rumah" },
  { value: "pi pi-building", label: "Gedung" },
  { value: "pi pi-shop", label: "Dapur" },
  { value: "pi pi-car", label: "Parkir / Kendaraan" },
  { value: "pi pi-bolt", label: "Listrik" },
  { value: "pi pi-lightbulb", label: "Lampu" },
  { value: "pi pi-filter", label: "Air" },
  { value: "pi pi-sparkles", label: "Kebersihan" },
  { value: "pi pi-trash", label: "Sampah" },
  { value: "pi pi-lock", label: "Kunci / Keamanan" },
  { value: "pi pi-shield", label: "Keamanan" },
  { value: "pi pi-camera", label: "CCTV" },
  { value: "pi pi-wrench", label: "Perbaikan" },
  { value: "pi pi-hammer", label: "Perkakas" },
  { value: "pi pi-shopping-cart", label: "Belanja" },
  { value: "pi pi-users", label: "Ruang Bersama" },
  { value: "pi pi-phone", label: "Telepon" },
  { value: "pi pi-clock", label: "Waktu / Jam" },
  { value: "pi pi-heart", label: "Kesehatan" },
  { value: "pi pi-star", label: "Lainnya" },
  { value: "pi pi-check", label: "Umum" },
] as const;

/** Ikon cadangan jika data tidak punya ikon */
export const DEFAULT_ICON = "pi pi-check";
