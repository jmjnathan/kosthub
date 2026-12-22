import { z } from "zod";
import type { BillingPeriod } from "@/lib/utils/billing";
import { isValidIsoDate } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { optionalText, requiredText } from "@/lib/validations/helpers";

export const INVOICE_ITEM_TYPES = ["RENT", "UTILITY", "SERVICE", "DEPOSIT", "LATE_FEE", "DISCOUNT", "OTHER"] as const;
export type InvoiceItemTypeValue = (typeof INVOICE_ITEM_TYPES)[number];

export const INVOICE_LIMITS = {
  maxItems: 30,
  maxQuantity: 999,
  /** Pilihan bulan di Terbitkan Tagihan Bulanan: beberapa bulan ke belakang s.d. bulan depan */
  generateMonthsBack: 3,
} as const;

const MAX_MONEY = 1_000_000_000;

/**
 * Satu baris rincian di form. `key` hanya untuk React (baris baru belum punya id).
 * Diskon diisi nominal positif; di database disimpan sebagai amount negatif.
 */
export type InvoiceItemValues = {
  key: string;
  type: InvoiceItemTypeValue;
  description: string;
  quantity: number | null;
  unitPrice: number | null;
};

/** Nilai form Buat/Ubah Tagihan. Tanggal "YYYY-MM-DD". */
export type InvoiceFormValues = {
  leaseId: string;
  issueDate: string;
  dueDate: string;
  /** Kosong = tagihan di luar periode sewa (perbaikan, denda, dll) */
  periodStart: string;
  periodEnd: string;
  items: InvoiceItemValues[];
  notes: string;
  /** true = langsung terbit (terlihat di portal penghuni), false = simpan sebagai draf */
  publish: boolean;
};

export const newItemKey = () => Math.random().toString(36).slice(2, 10);

export const emptyInvoiceItem = (type: InvoiceItemTypeValue = "OTHER"): InvoiceItemValues => ({
  key: newItemKey(),
  type,
  description: "",
  quantity: 1,
  unitPrice: null,
});

export const INVOICE_FORM_DEFAULTS: Omit<InvoiceFormValues, "items"> = {
  leaseId: "",
  issueDate: "",
  dueDate: "",
  periodStart: "",
  periodEnd: "",
  notes: "",
  publish: true,
};

// ----------------------------------------------------------------------------
//  Hitungan nominal (dipakai form untuk ringkasan & server untuk kolom tersimpan)
// ----------------------------------------------------------------------------

type ItemAmountInput = { type: InvoiceItemTypeValue; quantity: number | null; unitPrice: number | null };

/** Nominal satu baris; negatif untuk diskon */
export function itemAmount(item: ItemAmountInput): number {
  const value = (item.quantity ?? 0) * (item.unitPrice ?? 0);
  return item.type === "DISCOUNT" ? -value : value;
}

/** Kolom ringkasan tagihan: subtotal (tanpa denda & diskon) + denda − diskon = total */
export function invoiceTotals(items: ItemAmountInput[]) {
  let subtotal = 0;
  let lateFee = 0;
  let discount = 0;
  for (const item of items) {
    const value = (item.quantity ?? 0) * (item.unitPrice ?? 0);
    if (item.type === "DISCOUNT") discount += value;
    else if (item.type === "LATE_FEE") lateFee += value;
    else subtotal += value;
  }
  return { subtotal, lateFee, discount, total: subtotal + lateFee - discount };
}

/** "Sewa kamar 102 · 1 Des 2026 – 31 Des 2026" */
export function rentItemDescription(roomCode: string, period: { start: string; end: string }): string {
  return `Sewa kamar ${roomCode} · ${formatDate(period.start)} – ${formatDate(period.end)}`;
}

/**
 * Isian otomatis tagihan sewa satu periode: tanggal periode, jatuh tempo, dan baris sewa.
 * Jatuh tempo kontrak yang sudah lewat dari tanggal terbit diganti tanggal terbit.
 */
export function rentPrefill(
  lease: { roomCode: string; monthlyRent: number },
  period: BillingPeriod,
  issueDate: string,
): Pick<InvoiceFormValues, "periodStart" | "periodEnd" | "dueDate"> & { item: InvoiceItemValues } {
  return {
    periodStart: period.start,
    periodEnd: period.end,
    dueDate: issueDate && period.due < issueDate ? issueDate : period.due,
    item: {
      key: newItemKey(),
      type: "RENT",
      description: rentItemDescription(lease.roomCode, period),
      quantity: 1,
      unitPrice: lease.monthlyRent,
    },
  };
}

// ----------------------------------------------------------------------------
//  Skema
// ----------------------------------------------------------------------------

const requiredDate = (label: string) =>
  z.string().min(1, `${label} wajib diisi`).refine(isValidIsoDate, `${label} tidak valid`);

const optionalDate = (label: string) => z.string().refine((v) => v === "" || isValidIsoDate(v), `${label} tidak valid`);

/** Aturan satu baris rincian; form juga memakainya untuk menandai baris yang salah */
export const invoiceItemSchema = z.object({
  type: z.enum(INVOICE_ITEM_TYPES, { message: "Jenis wajib dipilih" }),
  description: requiredText("Keterangan", 150),
  quantity: z
    .number({ invalid_type_error: "Jumlah wajib diisi", required_error: "Jumlah wajib diisi" })
    .int("Jumlah harus bilangan bulat")
    .min(1, "Jumlah minimal 1")
    .max(INVOICE_LIMITS.maxQuantity, `Jumlah maksimal ${INVOICE_LIMITS.maxQuantity}`),
  unitPrice: z
    .number({ invalid_type_error: "Harga wajib diisi", required_error: "Harga wajib diisi" })
    .int("Harga harus bilangan bulat")
    .min(1, "Harga harus lebih dari 0")
    .max(MAX_MONEY, "Harga terlalu besar"),
});

export type InvoiceItemData = z.output<typeof invoiceItemSchema>;

/** Aturan yang sama dipakai di form (klien) dan di Server Action. */
export const invoiceSchema = z
  .object({
    leaseId: z.string().min(1, "Kontrak wajib dipilih"),
    issueDate: requiredDate("Tanggal terbit"),
    dueDate: requiredDate("Jatuh tempo"),
    periodStart: optionalDate("Awal periode"),
    periodEnd: optionalDate("Akhir periode"),
    items: z
      .array(invoiceItemSchema)
      .min(1, "Tambahkan minimal 1 rincian tagihan")
      .max(INVOICE_LIMITS.maxItems, `Rincian maksimal ${INVOICE_LIMITS.maxItems} baris`),
    notes: optionalText("Catatan", 1000),
    publish: z.boolean(),
  })
  .superRefine((d, ctx) => {
    if (d.dueDate < d.issueDate) {
      ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Jatuh tempo tidak boleh sebelum tanggal terbit" });
    }
    if (d.periodStart && !d.periodEnd) {
      ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "Isi akhir periode, atau kosongkan keduanya" });
    }
    if (!d.periodStart && d.periodEnd) {
      ctx.addIssue({ code: "custom", path: ["periodStart"], message: "Isi awal periode, atau kosongkan keduanya" });
    }
    if (d.periodStart && d.periodEnd && d.periodEnd < d.periodStart) {
      ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "Akhir periode tidak boleh sebelum awal periode" });
    }
    const { total } = invoiceTotals(d.items);
    if (total <= 0) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Total tagihan harus lebih dari 0. Periksa nominal diskon." });
    } else if (total > MAX_MONEY) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Total tagihan terlalu besar" });
    }
  });

export type InvoiceData = z.output<typeof invoiceSchema>;

// ----------------------------------------------------------------------------
//  Batalkan tagihan & terbitkan tagihan bulanan
// ----------------------------------------------------------------------------

export type VoidInvoiceValues = { reason: string };

export const voidInvoiceSchema = z.object({ reason: requiredText("Alasan", 300) });

export type GenerateInvoicesValues = {
  /** Bulan periode sewa, "YYYY-MM" */
  month: string;
  publish: boolean;
};

export const generateInvoicesSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Bulan tidak valid"),
  publish: z.boolean(),
});
