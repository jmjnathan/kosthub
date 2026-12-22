import { z } from "zod";
import { prisma } from "@/lib/prisma";

/**
 * Pengaturan global disimpan di tabel `settings` (key → JSON).
 * Nanti diisi dari menu Admin → Pengaturan; sementara lewat seed / database.
 */
export const SETTING_KEYS = {
  /** Rekening tujuan transfer sewa, tampil di portal penghuni */
  bankAccounts: "payment.bankAccounts",
} as const;

const bankAccountSchema = z.object({
  bankName: z.string().min(1),
  accountNumber: z.string().min(1),
  accountName: z.string().min(1),
});

export type BankAccount = z.infer<typeof bankAccountSchema>;

/** Rekening tujuan transfer. Isi yang rusak / belum diatur → daftar kosong (portal menyuruh hubungi pengelola). */
export async function getBankAccounts(): Promise<BankAccount[]> {
  const row = await prisma.setting.findUnique({ where: { key: SETTING_KEYS.bankAccounts } });
  const parsed = z.array(bankAccountSchema).safeParse(row?.value);
  return parsed.success ? parsed.data : [];
}
