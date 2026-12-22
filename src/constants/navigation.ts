export type NavItem = {
  label: string;
  icon?: string;
  href?: string;
  children?: NavItem[];
};

export type NavArea = "admin" | "portal" | "guest";

// Sidebar Admin — urutan mengikuti desain (Dashboard → Master Data)
export const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", icon: "pi pi-chart-bar", href: "/admin" },
  { label: "Manajemen Kamar", icon: "pi pi-home", href: "/admin/kamar" },
  {
    label: "Penghuni & Kontrak",
    icon: "pi pi-users",
    children: [
      { label: "Penghuni", href: "/admin/penghuni" },
      { label: "Kontrak", href: "/admin/kontrak" },
    ],
  },
  {
    label: "Keuangan",
    icon: "pi pi-wallet",
    children: [
      { label: "Tagihan", href: "/admin/tagihan" },
      { label: "Pembayaran", href: "/admin/pembayaran" },
      { label: "Pengeluaran", href: "/admin/keuangan/pengeluaran" },
      { label: "Laporan Laba-Rugi", href: "/admin/keuangan/laporan" },
    ],
  },
  { label: "Tiket Komplain", icon: "pi pi-wrench", href: "/admin/komplain" },
  {
    label: "Reservasi & Survey",
    icon: "pi pi-calendar",
    children: [
      { label: "Reservasi", href: "/admin/reservasi" },
      { label: "Janji Survey", href: "/admin/survey" },
    ],
  },
  { label: "Pengumuman", icon: "pi pi-megaphone", href: "/admin/pengumuman" },
  {
    label: "Master Data",
    icon: "pi pi-cog",
    children: [
      { label: "Users", href: "/admin/master/users" },
      { label: "Tipe Kamar", href: "/admin/master/tipe-kamar" },
      { label: "Fasilitas", href: "/admin/master/fasilitas" },
      { label: "Aturan Kos", href: "/admin/master/aturan-kos" },
      { label: "Kategori Komplain", href: "/admin/master/kategori-komplain" },
      { label: "Kategori Pengeluaran", href: "/admin/master/kategori-pengeluaran" },
      { label: "Syarat & Ketentuan", href: "/admin/master/syarat-ketentuan" },
    ],
  },
  { label: "Log Aktivitas", icon: "pi pi-history", href: "/admin/log-aktivitas" },
];

// Portal Penghuni — juga dipakai sebagai bottom navigation di mobile
export const PORTAL_NAV: NavItem[] = [
  { label: "Beranda", icon: "pi pi-home", href: "/portal" },
  { label: "Tagihan", icon: "pi pi-file", href: "/portal/tagihan" },
  { label: "Komplain", icon: "pi pi-comment", href: "/portal/komplain" },
  { label: "Akun", icon: "pi pi-user", href: "/portal/profil" },
];

export const GUEST_NAV: NavItem[] = [
  { label: "Katalog Kamar", icon: "pi pi-th-large", href: "/" },
  { label: "Janji Survey", icon: "pi pi-calendar", href: "/survey" },
  { label: "Reservasi", icon: "pi pi-bookmark", href: "/reservasi" },
  { label: "Syarat & Ketentuan", icon: "pi pi-file-check", href: "/syarat-ketentuan" },
];

export const NAV_BY_AREA: Record<NavArea, NavItem[]> = {
  admin: ADMIN_NAV,
  portal: PORTAL_NAV,
  guest: GUEST_NAV,
};
