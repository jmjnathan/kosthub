import { prisma } from "@/lib/prisma";
import { dbDateToIso } from "@/lib/utils/date";
import type { ExpenseFormValues } from "@/lib/validations/expense";

export type ExpenseRow = {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "YYYY-MM" untuk filter bulan */
  month: string;
  category: string;
  description: string;
  vendor: string | null;
  amount: number;
  receiptUrl: string | null;
  createdBy: string | null;
};

export async function getExpenseRows(): Promise<ExpenseRow[]> {
  const rows = await prisma.expense.findMany({
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    include: { category: { select: { name: true } }, createdBy: { select: { name: true, username: true } } },
  });
  return rows.map((e) => {
    const date = dbDateToIso(e.expenseDate);
    return {
      id: e.id,
      date,
      month: date.slice(0, 7),
      category: e.category.name,
      description: e.description,
      vendor: e.vendor,
      amount: e.amount,
      receiptUrl: e.receiptUrl,
      createdBy: e.createdBy ? (e.createdBy.name ?? e.createdBy.username) : null,
    };
  });
}

export type ExpenseCategoryOption = { value: string; label: string };

/** Kategori aktif; `keepId` = kategori yang sedang dipakai, tetap tampil walau sudah nonaktif */
export async function getExpenseCategoryOptions(keepId?: string): Promise<ExpenseCategoryOption[]> {
  const rows = await prisma.expenseCategory.findMany({
    where: { OR: [{ isActive: true }, ...(keepId ? [{ id: keepId }] : [])] },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
  return rows.map((c) => ({ value: c.id, label: c.name }));
}

export async function getExpenseForEdit(
  id: string,
): Promise<{ id: string; values: ExpenseFormValues; receiptUrl: string | null } | null> {
  const e = await prisma.expense.findUnique({ where: { id } });
  if (!e) return null;
  return {
    id: e.id,
    receiptUrl: e.receiptUrl,
    values: {
      categoryId: e.categoryId,
      amount: e.amount,
      expenseDate: dbDateToIso(e.expenseDate),
      description: e.description,
      vendor: e.vendor ?? "",
    },
  };
}
