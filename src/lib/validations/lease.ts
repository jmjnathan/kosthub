import { z } from "zod";
import { isValidIsoDate } from "@/lib/utils/date";
import { optionalText } from "@/lib/validations/helpers";

export const LATE_FEE_TYPES = ["PER_DAY", "FIXED", "PERCENTAGE"] as const;
export type LateFeeTypeValue = (typeof LATE_FEE_TYPES)[number];

export const LEASE_LIMITS = {
  durationMax: 60, // bulan
  billingDayMax: 28, // tanggal 29–31 tidak ada di setiap bulan
  graceMax: 31, // hari
} as const;

/**
 * Jenis kontrak (hanya di form; di database tersimpan sebagai durationMonths + autoRenew):
 *  - MONTHLY : bulanan, untuk penghuni yang minta sewa per bulan. Berlaku 1 bulan dan diperpanjang
 *              sebulan setiap kali sewa dibayar → durationMonths = 1, autoRenew = true,
 *              endDate = "berlaku s.d." (sudah dibayar sampai tanggal itu)
 *  - FIXED   : durasi tetap N bulan (mis. 12). Membayar sewa TIDAK menambah masa kontrak;
 *              untuk memperpanjang, ubah durasinya atau buat kontrak baru → autoRenew = false
 */
export const LEASE_TERMS = ["MONTHLY", "FIXED"] as const;
export type LeaseTerm = (typeof LEASE_TERMS)[number];

export const LEASE_TERM_LABEL: Record<LeaseTerm, string> = {
  MONTHLY: "Bulanan",
  FIXED: "Durasi Tetap",
};

/** Jenis kontrak dari kolom tersimpan: autoRenew hanya dipakai kontrak bulanan */
export const leaseTerm = (l: { autoRenew: boolean }): LeaseTerm => (l.autoRenew ? "MONTHLY" : "FIXED");

/** Nilai form Buat/Ubah Kontrak. Tanggal "YYYY-MM-DD"; angka boleh null selama belum diisi. */
export type LeaseFormValues = {
  tenantId: string;
  roomId: string;
  term: LeaseTerm;
  startDate: string;
  durationMonths: number | null;
  monthlyRent: number | null;
  billingDay: number | null;
  gracePeriodDays: number | null;
  lateFeeType: LateFeeTypeValue;
  lateFeeAmount: number | null;
  lateFeeMax: number | null;
  /** Kosong = kontrak tanpa deposit */
  depositAmount: number | null;
  depositReceived: boolean;
  notes: string;
};

export const LEASE_FORM_DEFAULTS: LeaseFormValues = {
  tenantId: "",
  roomId: "",
  term: "MONTHLY",
  startDate: "",
  durationMonths: 1,
  monthlyRent: null,
  billingDay: null,
  gracePeriodDays: 3,
  lateFeeType: "PER_DAY",
  lateFeeAmount: null,
  lateFeeMax: null,
  depositAmount: null,
  depositReceived: false,
  notes: "",
};

const MAX_MONEY = 1_000_000_000;

/** Angka bulat wajib dalam rentang */
const intRange = (label: string, min: number, max: number) =>
  z
    .number({ invalid_type_error: `${label} wajib diisi`, required_error: `${label} wajib diisi` })
    .int(`${label} harus bilangan bulat`)
    .min(min, `${label} minimal ${min}`)
    .max(max, `${label} maksimal ${max}`);

/** Nominal rupiah wajib (> 0) */
const money = (label: string) =>
  z
    .number({ invalid_type_error: `${label} wajib diisi`, required_error: `${label} wajib diisi` })
    .int(`${label} harus bilangan bulat`)
    .min(1, `${label} harus lebih dari 0`)
    .max(MAX_MONEY, `${label} terlalu besar`);

/** Nominal rupiah opsional (kosong = null) */
const optionalMoney = (label: string) =>
  z.number().int(`${label} harus bilangan bulat`).min(1, `${label} harus lebih dari 0`).max(MAX_MONEY, `${label} terlalu besar`).nullable();

/** Aturan yang sama dipakai di form (klien) dan di Server Action. */
export const leaseSchema = z
  .object({
    tenantId: z.string().min(1, "Penghuni wajib dipilih"),
    roomId: z.string().min(1, "Kamar wajib dipilih"),
    term: z.enum(LEASE_TERMS, { message: "Jenis kontrak wajib dipilih" }),
    startDate: z
      .string()
      .min(1, "Tanggal mulai wajib diisi")
      .refine(isValidIsoDate, "Tanggal mulai tidak valid"),
    durationMonths: intRange("Durasi", 1, LEASE_LIMITS.durationMax),
    monthlyRent: money("Sewa per bulan"),
    billingDay: intRange("Tanggal jatuh tempo", 1, LEASE_LIMITS.billingDayMax),
    gracePeriodDays: intRange("Masa tenggang", 0, LEASE_LIMITS.graceMax),
    lateFeeType: z.enum(LATE_FEE_TYPES, { message: "Jenis denda wajib dipilih" }),
    // Kosong = tanpa denda
    lateFeeAmount: z
      .number()
      .int("Denda harus bilangan bulat")
      .min(0, "Denda tidak boleh minus")
      .max(MAX_MONEY, "Denda terlalu besar")
      .nullable()
      .transform((v) => v ?? 0),
    lateFeeMax: optionalMoney("Batas denda"),
    depositAmount: optionalMoney("Deposit"),
    depositReceived: z.boolean(),
    notes: optionalText("Catatan", 1000),
  })
  .superRefine((d, ctx) => {
    if (d.lateFeeType === "PERCENTAGE" && d.lateFeeAmount > 100) {
      ctx.addIssue({ code: "custom", path: ["lateFeeAmount"], message: "Persentase denda maksimal 100%" });
    }
    if (d.depositReceived && !d.depositAmount) {
      ctx.addIssue({ code: "custom", path: ["depositAmount"], message: "Isi nominal deposit yang diterima" });
    }
  })
  // Bulanan: selalu 1 bulan & diperpanjang tiap bayar. Durasi tetap: tidak bertambah saat bayar.
  .transform((d) =>
    d.term === "MONTHLY" ? { ...d, durationMonths: 1, autoRenew: true } : { ...d, autoRenew: false },
  );

export type LeaseData = z.output<typeof leaseSchema>;

// ----------------------------------------------------------------------------
//  Akhiri / batalkan kontrak
// ----------------------------------------------------------------------------

/** ENDED = selesai (penghuni keluar sesuai kesepakatan), TERMINATED = diputus / dibatalkan */
export type EndLeaseValues = {
  outcome: "ENDED" | "TERMINATED";
  /** Tanggal penghuni keluar / kontrak dibatalkan */
  moveOutDate: string;
  reason: string;
  /** Selesaikan deposit sekarang (hanya jika deposit dipegang pengelola) */
  settleDeposit: boolean;
  depositDeduction: number | null;
  depositNote: string;
};

export const endLeaseSchema = z
  .object({
    outcome: z.enum(["ENDED", "TERMINATED"]),
    moveOutDate: z
      .string()
      .min(1, "Tanggal wajib diisi")
      .refine(isValidIsoDate, "Tanggal tidak valid"),
    reason: optionalText("Alasan", 500),
    settleDeposit: z.boolean(),
    depositDeduction: z
      .number()
      .int("Potongan harus bilangan bulat")
      .min(0, "Potongan tidak boleh minus")
      .max(MAX_MONEY, "Potongan terlalu besar")
      .nullable()
      .transform((v) => v ?? 0),
    depositNote: optionalText("Keterangan potongan", 300),
  })
  .superRefine((d, ctx) => {
    if (d.outcome === "TERMINATED" && !d.reason) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Alasan wajib diisi" });
    }
    if (d.settleDeposit && d.depositDeduction > 0 && !d.depositNote) {
      ctx.addIssue({ code: "custom", path: ["depositNote"], message: "Jelaskan alasan potongan deposit" });
    }
  });

export type EndLeaseData = z.output<typeof endLeaseSchema>;
