"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, nextSortOrder, prisma } from "@/lib/prisma";
import { expenseCategorySchema, type ExpenseCategoryFormValues } from "@/lib/validations/expense-category";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FormResult } from "@/types/action";

type CategoryResult = FormResult<ExpenseCategoryFormValues>;

function revalidateCategories() {
  revalidatePath("/admin/master/kategori-pengeluaran");
  revalidatePath("/admin/keuangan", "layout"); // pengeluaran & laporan laba-rugi
}

const nameTaken = (name: string): CategoryResult => ({
  ok: false,
  fieldErrors: { name: `Kategori ${name} sudah ada.` },
});

const findByName = (name: string, exceptId?: string) =>
  prisma.expenseCategory.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { id: true, name: true },
  });

const columns = (data: ExpenseCategoryFormValues) => ({
  name: data.name,
  description: data.description || null,
  isActive: data.isActive,
});

export async function createExpenseCategoryAction(input: ExpenseCategoryFormValues): Promise<CategoryResult> {
  const admin = await requireRole("ADMIN");
  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name);
  if (sameName) return nameTaken(sameName.name);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const sortOrder =
        data.sortOrder ?? nextSortOrder(await tx.expenseCategory.aggregate({ _max: { sortOrder: true } }));
      const category = await tx.expenseCategory.create({ data: { ...columns(data), sortOrder }, select: { id: true } });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "ExpenseCategory",
          entityId: category.id,
          description: `Menambah kategori pengeluaran ${data.name}`,
        },
        tx,
      );
      return category;
    });
    revalidateCategories();
    return { ok: true, id: created.id };
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }
}

export async function updateExpenseCategoryAction(
  id: string,
  input: ExpenseCategoryFormValues,
): Promise<CategoryResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.expenseCategory.findUnique({ where: { id }, select: { name: true, sortOrder: true } });
  if (!current) return { ok: false, error: "Kategori tidak ditemukan atau sudah dihapus." };

  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name, id);
  if (sameName) return nameTaken(sameName.name);
  const renamed = data.name !== current.name;

  try {
    await prisma.$transaction([
      prisma.expenseCategory.update({
        where: { id },
        data: { ...columns(data), sortOrder: data.sortOrder ?? current.sortOrder },
      }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "ExpenseCategory",
        entityId: id,
        description: `Mengubah kategori pengeluaran ${data.name}${renamed ? ` (sebelumnya ${current.name})` : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }

  revalidateCategories();
  return { ok: true, id };
}

/** Hapus kategori. Ditolak jika sudah dipakai transaksi pengeluaran: sarankan nonaktifkan. */
export async function deleteExpenseCategoryAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const category = await prisma.expenseCategory.findUnique({
    where: { id },
    select: { name: true, _count: { select: { expenses: true } } },
  });
  if (!category) return { ok: false, error: "Kategori tidak ditemukan." };
  if (category._count.expenses > 0) {
    return {
      ok: false,
      error: `Kategori ${category.name} sudah dipakai ${category._count.expenses} transaksi pengeluaran. Nonaktifkan saja agar tidak bisa dipilih lagi.`,
    };
  }

  await prisma.$transaction([
    prisma.expenseCategory.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "ExpenseCategory",
      entityId: id,
      description: `Menghapus kategori pengeluaran ${category.name}`,
    }),
  ]);

  revalidateCategories();
  return { ok: true };
}
