"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isoToDbDate } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";
import {
  EXPENSE_RECEIPT_LIMITS,
  expenseSchema,
  type ExpenseFormFields,
  type ExpenseFormValues,
} from "@/lib/validations/expense";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { logActivity } from "@/server/services/activity-log";
import { parsePhotoForm, removeFiles, storePhotos } from "@/server/services/photos";
import type { ActionResult, FormResult } from "@/types/action";

type ExpenseResult = FormResult<ExpenseFormFields>;

const RECEIPT_FOLDER = "receipts"; // folder privat, lihat app/uploads/[...path]/route.ts

const revalidateExpenses = () => revalidatePath("/admin", "layout"); // pengeluaran, laba-rugi, kategori

/** Catat (tanpa id) atau ubah pengeluaran. Struk: tetap, diganti, atau dihapus sesuai isi form. */
async function saveExpense(id: string | null, input: ExpenseFormValues, receiptForm: FormData): Promise<ExpenseResult> {
  const admin = await requireRole("ADMIN");
  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const receipt = parsePhotoForm(receiptForm, EXPENSE_RECEIPT_LIMITS);
  if ("error" in receipt) return { ok: false, fieldErrors: { receipt: receipt.error } };

  const [current, category] = await Promise.all([
    id ? prisma.expense.findUnique({ where: { id }, select: { categoryId: true, amount: true, receiptStorageKey: true } }) : null,
    prisma.expenseCategory.findUnique({ where: { id: data.categoryId }, select: { name: true, isActive: true } }),
  ]);
  if (id && !current) return { ok: false, error: "Pengeluaran tidak ditemukan." };
  // Kategori nonaktif hanya boleh dipertahankan, tidak bisa dipilih baru
  if (!category || (!category.isActive && current?.categoryId !== data.categoryId)) {
    return { ok: false, fieldErrors: { categoryId: "Kategori tidak tersedia lagi. Pilih yang lain." } };
  }

  const keepReceipt = receipt.plan.some((item) => "id" in item);
  const stored = await storePhotos(receipt.files, RECEIPT_FOLDER);
  if ("error" in stored) return { ok: false, fieldErrors: { receipt: stored.error } };
  const file = stored[0];

  const columns = {
    categoryId: data.categoryId,
    amount: data.amount,
    expenseDate: isoToDbDate(data.expenseDate),
    description: data.description,
    vendor: data.vendor || null,
    ...(!keepReceipt && { receiptUrl: file?.url ?? null, receiptStorageKey: file?.key ?? null }),
  };

  let savedId: string;
  try {
    savedId = await prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.expense.update({ where: { id }, data: columns, select: { id: true } })
        : await tx.expense.create({ data: { ...columns, createdById: admin.id }, select: { id: true } });
      await logActivity(
        {
          actorId: admin.id,
          action: id ? "UPDATE" : "CREATE",
          entityType: "Expense",
          entityId: saved.id,
          description: `${id ? "Mengubah" : "Mencatat"} pengeluaran ${category.name} ${formatRupiah(data.amount)}: ${data.description}`,
          ...(current && { metadata: { before: { amount: current.amount }, after: { amount: data.amount } } }),
        },
        tx,
      );
      return saved.id;
    });
  } catch (e) {
    await removeFiles([file?.key]);
    throw e;
  }

  if (current && !keepReceipt) await removeFiles([current.receiptStorageKey]);
  revalidateExpenses();
  return { ok: true, id: savedId };
}

export async function createExpenseAction(input: ExpenseFormValues, receiptForm: FormData): Promise<ExpenseResult> {
  return saveExpense(null, input, receiptForm);
}

export async function updateExpenseAction(id: string, input: ExpenseFormValues, receiptForm: FormData): Promise<ExpenseResult> {
  return saveExpense(id, input, receiptForm);
}

export async function deleteExpenseAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const e = await prisma.expense.findUnique({
    where: { id },
    select: { amount: true, description: true, receiptStorageKey: true },
  });
  if (!e) return { ok: false, error: "Pengeluaran tidak ditemukan." };

  await prisma.$transaction([
    prisma.expense.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "Expense",
      entityId: id,
      description: `Menghapus pengeluaran ${formatRupiah(e.amount)}: ${e.description}`,
    }),
  ]);
  await removeFiles([e.receiptStorageKey]);
  revalidateExpenses();
  return { ok: true };
}
