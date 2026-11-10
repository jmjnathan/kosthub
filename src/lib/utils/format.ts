/**
 * Zona waktu aplikasi. Wajib eksplisit karena server (Vercel) berjalan di UTC,
 * sedangkan pengguna di WIB — tanpa ini tanggal bisa bergeser satu hari.
 */
export const APP_TIME_ZONE = "Asia/Jakarta";

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

/** 1500000 → "Rp 1.500.000" */
export function formatRupiah(value: number): string {
  return rupiahFormatter.format(value);
}

/** Tanggal format Indonesia (WIB), default "10 Nov 2026" */
export function formatDate(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: APP_TIME_ZONE, ...options }).format(new Date(value));
}

/**
 * Nilai untuk kolom `@db.Date` (tanggal tanpa jam): selalu 00:00 UTC.
 * Contoh: dateOnly(2026, 10, 15) → 15 November 2026 (bulan 0-based seperti Date).
 */
export function dateOnly(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}
