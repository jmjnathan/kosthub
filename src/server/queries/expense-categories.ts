import { toActiveStatus, type ActiveStatus } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import type { ExpenseCategoryFormValues } from "@/lib/validations/expense-category";

export type ExpenseCategoryRow = {
  id: string;
  name: string;
  description: string | null;
  /** Jumlah transaksi pengeluaran dengan kategori ini */
  expenseCount: number;
  sortOrder: number;
  status: ActiveStatus;
};

export async function getExpenseCategoryRows(): Promise<ExpenseCategoryRow[]> {
  const categories = await prisma.expenseCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { expenses: true } } },
  });
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    expenseCount: c._count.expenses,
    sortOrder: c.sortOrder,
    status: toActiveStatus(c.isActive),
  }));
}

export async function getExpenseCategoryForEdit(
  id: string,
): Promise<{ id: string; name: string; values: ExpenseCategoryFormValues } | null> {
  const c = await prisma.expenseCategory.findUnique({ where: { id } });
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    values: { name: c.name, description: c.description ?? "", sortOrder: c.sortOrder, isActive: c.isActive },
  };
}
