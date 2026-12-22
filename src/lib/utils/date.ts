import { APP_TIME_ZONE } from "@/lib/utils/format";

/**
 * Tanggal tanpa jam (kolom `@db.Date`) dikirim antara form dan server sebagai teks "YYYY-MM-DD".
 * Dengan begitu tanggal tidak bergeser karena beda zona waktu browser (WIB) dan server (UTC).
 *
 *   Calendar (Date lokal) ──toIsoDate──▶ "2026-12-04" ──isoToDbDate──▶ kolom @db.Date (00:00 UTC)
 *   kolom @db.Date ──dbDateToIso──▶ "2026-12-04" ──parseIsoDate──▶ Calendar (Date lokal)
 */

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** Date lokal (dari Calendar PrimeReact) → "YYYY-MM-DD" */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" → Date lokal jam 00:00 (untuk Calendar). Teks kosong/tidak valid → null */
export function parseIsoDate(iso: string | null | undefined): Date | null {
  if (!iso || !ISO_DATE.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "YYYY-MM-DD" → nilai kolom @db.Date (00:00 UTC) */
export function isoToDbDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Nilai kolom @db.Date → "YYYY-MM-DD" */
export function dbDateToIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** true jika teks "YYYY-MM-DD" adalah tanggal yang benar-benar ada (bukan 31 Februari) */
export function isValidIsoDate(iso: string): boolean {
  if (!ISO_DATE.test(iso)) return false;
  return dbDateToIso(isoToDbDate(iso)) === iso;
}

/** Tanggal (WIB) dari sebuah waktu, "YYYY-MM-DD"; mis. kolom DateTime paidAt → tanggal bayar */
export function wibDateIso(date: Date): string {
  // Locale en-CA memformat tanggal sebagai YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIME_ZONE }).format(date);
}

/** Jam (WIB) dari sebuah waktu, "HH:mm" 24 jam */
export function wibTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(date);
}

/** Tanggal hari ini menurut WIB, "YYYY-MM-DD" (server berjalan di UTC) */
export function todayIso(): string {
  return wibDateIso(new Date());
}

/**
 * Tanggal akhir kontrak: sehari sebelum tanggal yang sama `months` bulan kemudian.
 * 2026-01-01 + 12 → 2026-12-31 · 2026-03-15 + 1 → 2026-04-14 · 2026-01-31 + 1 → 2026-02-27
 */
export function leaseEndIso(startIso: string, months: number): string {
  const [y, m, d] = startIso.split("-").map(Number);
  const daysInTarget = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const sameDay = new Date(Date.UTC(y, m - 1 + months, Math.min(d, daysInTarget)));
  sameDay.setUTCDate(sameDay.getUTCDate() - 1);
  return dbDateToIso(sameDay);
}

/** Geser tanggal sejumlah hari: addDaysIso("2026-12-31", 1) → "2027-01-01" */
export function addDaysIso(iso: string, days: number): string {
  const date = isoToDbDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return dbDateToIso(date);
}

/**
 * Tanggal yang sama `months` bulan kemudian; tanggal 29–31 dipotong ke akhir bulan.
 * 2026-01-15 + 1 → 2026-02-15 · 2026-01-31 + 1 → 2026-02-28
 */
export function addMonthsIso(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const daysInTarget = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return dbDateToIso(new Date(Date.UTC(y, m - 1 + months, Math.min(d, daysInTarget))));
}

/** Selisih bulan kalender antara dua tanggal/bulan ("YYYY-MM" atau "YYYY-MM-DD"), to − from */
export function monthsBetween(fromIso: string, toIso: string): number {
  const [fy, fm] = fromIso.split("-").map(Number);
  const [ty, tm] = toIso.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/** Rentang waktu kolom DateTime untuk bulan `fromMonth` s.d. `toMonth` ("YYYY-MM", inklusif) menurut WIB */
export function wibMonthRange(fromMonth: string, toMonth = fromMonth): { gte: Date; lt: Date } {
  const next = addMonthsIso(`${toMonth}-01`, 1);
  return { gte: new Date(`${fromMonth}-01T00:00:00+07:00`), lt: new Date(`${next}T00:00:00+07:00`) };
}

/** Selisih hari kalender antara dua tanggal "YYYY-MM-DD" (to − from) */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((isoToDbDate(toIso).getTime() - isoToDbDate(fromIso).getTime()) / 86_400_000);
}
