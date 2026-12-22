import { z } from "zod";
import { isValidIsoDate, todayIso } from "@/lib/utils/date";
import { optionalText, requiredText } from "@/lib/validations/helpers";

/** Satu foto struk / nota, dikompres di browser sebelum diunggah */
export const EXPENSE_RECEIPT_LIMITS = {
  maxCount: 1,
  maxBytes: 2 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
} as const;

/** Nilai form Catat / Ubah Pengeluaran. Tanggal "YYYY-MM-DD". */
export type ExpenseFormValues = {
  categoryId: string;
  amount: number | null;
  expenseDate: string;
  description: string;
  vendor: string;
};

/** Field error form: semua isian + "receipt" (foto struk) */
export type ExpenseFormFields = ExpenseFormValues & { receipt: unknown };

export const EXPENSE_FORM_DEFAULTS: ExpenseFormValues = {
  categoryId: "",
  amount: null,
  expenseDate: "",
  description: "",
  vendor: "",
};

export const expenseSchema = z
  .object({
    categoryId: z.string().min(1, "Kategori wajib dipilih"),
    amount: z
      .number({ invalid_type_error: "Jumlah wajib diisi", required_error: "Jumlah wajib diisi" })
      .int("Jumlah harus bilangan bulat")
      .min(1, "Jumlah harus lebih dari 0")
      .max(1_000_000_000, "Jumlah terlalu besar"),
    expenseDate: z.string().min(1, "Tanggal wajib diisi").refine(isValidIsoDate, "Tanggal tidak valid"),
    description: requiredText("Keterangan", 200),
    vendor: optionalText("Dibayar kepada", 100),
  })
  .superRefine((d, ctx) => {
    if (d.expenseDate > todayIso()) {
      ctx.addIssue({ code: "custom", path: ["expenseDate"], message: "Tanggal tidak boleh setelah hari ini" });
    }
  });
