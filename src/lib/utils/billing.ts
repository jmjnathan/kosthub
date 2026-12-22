import type { InvoiceStatus, LateFeeType } from "@prisma/client";
import { addMonthsIso, daysBetween, leaseEndIso, monthsBetween } from "@/lib/utils/date";

/**
 * Periode sewa bulanan sebuah kontrak. Periode mengikuti tanggal mulai kontrak, bukan awal bulan:
 * kontrak mulai 15 Maret → periode 15 Mar–14 Apr, 15 Apr–14 Mei, dst. (sama dengan perhitungan
 * tanggal akhir kontrak di leaseEndIso, jadi "berlaku s.d." kontrak bulanan selalu pas akhir periode).
 * Jatuh tempo = tanggal `billingDay` di bulan awal periode (sewa dibayar di muka).
 */
export type BillingPeriod = {
  /** 0 = bulan pertama kontrak */
  index: number;
  start: string;
  end: string;
  due: string;
};

type LeaseBilling = { startDate: string; billingDay: number };

export function billingPeriod(lease: LeaseBilling, index: number): BillingPeriod {
  const start = addMonthsIso(lease.startDate, index);
  const end = leaseEndIso(lease.startDate, index + 1);
  const billingDate = `${start.slice(0, 7)}-${String(lease.billingDay).padStart(2, "0")}`;
  // Bulan pertama: jatuh tempo tidak boleh sebelum penghuni mulai menempati kamar
  const due = billingDate < lease.startDate ? lease.startDate : billingDate;
  return { index, start, end, due };
}

/** Indeks periode yang dimulai pada bulan `month` ("YYYY-MM"); negatif = sebelum kontrak mulai */
export function periodIndexForMonth(leaseStart: string, month: string): number {
  return monthsBetween(leaseStart, month);
}

/** Indeks periode terakhir yang jatuh temponya tidak melewati `dueBy` ("YYYY-MM-DD"); negatif = belum ada */
export function lastPeriodDueBy(lease: LeaseBilling, dueBy: string): number {
  const index = periodIndexForMonth(lease.startDate, dueBy);
  if (index < 0) return index;
  return billingPeriod(lease, index).due > dueBy ? index - 1 : index;
}

/** Indeks periode yang sedang berjalan pada tanggal `today` (0 jika kontrak belum mulai) */
export function currentPeriodIndex(lease: LeaseBilling, today: string): number {
  const index = periodIndexForMonth(lease.startDate, today);
  if (index <= 0) return 0;
  return billingPeriod(lease, index).start > today ? index - 1 : index;
}

// ----------------------------------------------------------------------------
//  Denda keterlambatan
// ----------------------------------------------------------------------------

export type LateFeeTerms = {
  gracePeriodDays: number;
  lateFeeType: LateFeeType;
  /** Rupiah (FIXED / PER_DAY) atau persen (PERCENTAGE) */
  lateFeeAmount: number;
  lateFeeMax: number | null;
};

/**
 * Denda satu tagihan pada tanggal `today`. Hari denda dihitung setelah masa tenggang:
 * jatuh tempo 10, tenggang 5 hari → tanggal 15 belum kena, tanggal 16 = 1 hari denda.
 * `base` = nilai tagihan tanpa denda (untuk denda persen).
 */
export function lateFeeOn(terms: LateFeeTerms, base: number, dueIso: string, today: string): { days: number; fee: number } {
  const days = Math.max(daysBetween(dueIso, today) - terms.gracePeriodDays, 0);
  if (days === 0 || terms.lateFeeAmount <= 0) return { days, fee: 0 };
  if (terms.lateFeeType === "FIXED") return { days, fee: terms.lateFeeAmount };
  const raw = terms.lateFeeType === "PER_DAY" ? terms.lateFeeAmount * days : Math.round((base * terms.lateFeeAmount) / 100);
  return { days, fee: terms.lateFeeMax ? Math.min(raw, terms.lateFeeMax) : raw };
}

// ----------------------------------------------------------------------------
//  Status tagihan
// ----------------------------------------------------------------------------

/** Tagihan terbit yang belum lunas */
export const OPEN_INVOICE_STATUSES = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] as const satisfies InvoiceStatus[];

export const isOpenInvoice = (status: InvoiceStatus) => (OPEN_INVOICE_STATUSES as readonly string[]).includes(status);

/**
 * Status yang ditampilkan: tagihan belum lunas yang sudah lewat jatuh tempo tampil "Terlambat"
 * walau di database masih Belum Bayar / Dibayar Sebagian (status tersimpan baru diubah saat denda dihitung).
 */
export function invoiceDisplayStatus(status: InvoiceStatus, dueIso: string, today: string): InvoiceStatus {
  if ((status === "UNPAID" || status === "PARTIALLY_PAID") && dueIso < today) return "OVERDUE";
  return status;
}

/** Sisa hari ke jatuh tempo tagihan belum lunas: "3 hari lagi" / "Jatuh tempo hari ini" / "Terlambat 2 hari" */
export function dueInDaysText(days: number): string {
  if (days < 0) return `Terlambat ${-days} hari`;
  if (days === 0) return "Jatuh tempo hari ini";
  return `${days} hari lagi`;
}

/** Warna teks penanda jatuh tempo: merah = terlambat, oranye = ≤ 3 hari lagi */
export function dueInDaysTone(days: number): string {
  if (days < 0) return "text-red-500";
  return days <= 3 ? "text-orange-500" : "text-500";
}
