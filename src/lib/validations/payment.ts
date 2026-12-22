import { z } from "zod";
import { isValidIsoDate, todayIso } from "@/lib/utils/date";
import { optionalText, requiredText } from "@/lib/validations/helpers";

/** Metode yang bisa dicatat admin; pembayaran online dibuat oleh payment gateway */
export const MANUAL_PAYMENT_METHODS = ["BANK_TRANSFER", "CASH"] as const;
export type ManualPaymentMethod = (typeof MANUAL_PAYMENT_METHODS)[number];

/** Satu foto bukti (struk transfer / kwitansi), dikompres di browser sebelum diunggah */
export const PAYMENT_PROOF_LIMITS = {
  maxCount: 1,
  maxBytes: 2 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
} as const;

const MAX_MONEY = 1_000_000_000;

/** Nilai form Catat / Ubah Pembayaran. Tanggal "YYYY-MM-DD". */
export type PaymentFormValues = {
  invoiceId: string;
  method: ManualPaymentMethod;
  amount: number | null;
  paidDate: string;
  senderBankName: string;
  senderAccountName: string;
  /** Transfer: true = sudah dicek di mutasi rekening (langsung Terverifikasi), false = Menunggu Verifikasi */
  verified: boolean;
};

/** Field error form pembayaran: semua isian + "proof" (foto bukti) */
export type PaymentFormFields = PaymentFormValues & { proof: unknown };

export const PAYMENT_FORM_DEFAULTS: PaymentFormValues = {
  invoiceId: "",
  method: "BANK_TRANSFER",
  amount: null,
  paidDate: "",
  senderBankName: "",
  senderAccountName: "",
  verified: true,
};

const amountField = (label: string) =>
  z
    .number({ invalid_type_error: `${label} wajib diisi`, required_error: `${label} wajib diisi` })
    .int(`${label} harus bilangan bulat`)
    .min(1, `${label} harus lebih dari 0`)
    .max(MAX_MONEY, `${label} terlalu besar`);

/** Aturan yang sama dipakai di form (klien) dan di Server Action. Batas sisa tagihan dicek di server. */
export const paymentSchema = z
  .object({
    invoiceId: z.string().min(1, "Tagihan wajib dipilih"),
    method: z.enum(MANUAL_PAYMENT_METHODS, { message: "Metode wajib dipilih" }),
    amount: amountField("Jumlah"),
    paidDate: z
      .string()
      .min(1, "Tanggal bayar wajib diisi")
      .refine(isValidIsoDate, "Tanggal bayar tidak valid"),
    senderBankName: optionalText("Bank pengirim", 100),
    senderAccountName: optionalText("Nama pemilik rekening", 100),
    verified: z.boolean(),
  })
  .superRefine((d, ctx) => {
    if (d.paidDate > todayIso()) {
      ctx.addIssue({ code: "custom", path: ["paidDate"], message: "Tanggal bayar tidak boleh setelah hari ini" });
    }
  })
  // Tunai diterima langsung oleh admin, jadi selalu terverifikasi; data rekening hanya untuk transfer
  .transform((d) =>
    d.method === "CASH" ? { ...d, verified: true, senderBankName: "", senderAccountName: "" } : d,
  );

export type PaymentData = z.output<typeof paymentSchema>;

// ----------------------------------------------------------------------------
//  Verifikasi & tolak pembayaran yang menunggu verifikasi
// ----------------------------------------------------------------------------

export type VerifyPaymentValues = {
  /** Nominal yang benar-benar masuk ke rekening (bisa berbeda dari yang dilaporkan) */
  amount: number | null;
};

export const verifyPaymentSchema = z.object({ amount: amountField("Jumlah diterima") });

export type RejectPaymentValues = { reason: string };

export const rejectPaymentSchema = z.object({ reason: requiredText("Alasan", 300) });

// ----------------------------------------------------------------------------
//  Portal penghuni — Konfirmasi Pembayaran (upload bukti transfer)
// ----------------------------------------------------------------------------

/** Nilai form Konfirmasi Pembayaran. Tagihannya dari URL, bukan isian. */
export type PaymentConfirmValues = {
  amount: number | null;
  /** "YYYY-MM-DD" */
  transferDate: string;
  senderBankName: string;
  senderAccountName: string;
};

/** Field error form konfirmasi: semua isian + "proof" (foto bukti transfer, wajib) */
export type PaymentConfirmFields = PaymentConfirmValues & { proof: unknown };

export const PAYMENT_CONFIRM_DEFAULTS: PaymentConfirmValues = {
  amount: null,
  transferDate: "",
  senderBankName: "",
  senderAccountName: "",
};

/** Batas sisa tagihan & wajib foto bukti dicek terpisah (form & Server Action) */
export const paymentConfirmSchema = z
  .object({
    amount: amountField("Jumlah transfer"),
    transferDate: z
      .string()
      .min(1, "Tanggal transfer wajib diisi")
      .refine(isValidIsoDate, "Tanggal transfer tidak valid"),
    senderBankName: requiredText("Bank / e-wallet pengirim", 100),
    senderAccountName: requiredText("Nama pemilik rekening", 100),
  })
  .superRefine((d, ctx) => {
    if (d.transferDate > todayIso()) {
      ctx.addIssue({ code: "custom", path: ["transferDate"], message: "Tanggal transfer tidak boleh setelah hari ini" });
    }
  });

export type PaymentConfirmData = z.output<typeof paymentConfirmSchema>;

export const PROOF_REQUIRED_MESSAGE = "Foto bukti transfer wajib diunggah";
