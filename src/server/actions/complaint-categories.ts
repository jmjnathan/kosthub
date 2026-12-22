"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, nextSortOrder, prisma } from "@/lib/prisma";
import { complaintCategorySchema, type ComplaintCategoryFormValues } from "@/lib/validations/complaint-category";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FormResult } from "@/types/action";

type CategoryResult = FormResult<ComplaintCategoryFormValues>;

function revalidateCategories() {
  revalidatePath("/admin/master/kategori-komplain");
  revalidatePath("/admin/komplain");
  revalidatePath("/portal/komplain"); // pilihan kategori saat penghuni mengirim komplain
}

const nameTaken = (name: string): CategoryResult => ({
  ok: false,
  fieldErrors: { name: `Kategori ${name} sudah ada.` },
});

const findByName = (name: string, exceptId?: string) =>
  prisma.complaintCategory.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { id: true, name: true },
  });

export async function createComplaintCategoryAction(input: ComplaintCategoryFormValues): Promise<CategoryResult> {
  const admin = await requireRole("ADMIN");
  const parsed = complaintCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name);
  if (sameName) return nameTaken(sameName.name);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const sortOrder =
        data.sortOrder ?? nextSortOrder(await tx.complaintCategory.aggregate({ _max: { sortOrder: true } }));
      const category = await tx.complaintCategory.create({ data: { ...data, sortOrder }, select: { id: true } });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "ComplaintCategory",
          entityId: category.id,
          description: `Menambah kategori komplain ${data.name}`,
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

export async function updateComplaintCategoryAction(
  id: string,
  input: ComplaintCategoryFormValues,
): Promise<CategoryResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.complaintCategory.findUnique({ where: { id }, select: { name: true, sortOrder: true } });
  if (!current) return { ok: false, error: "Kategori tidak ditemukan atau sudah dihapus." };

  const parsed = complaintCategorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name, id);
  if (sameName) return nameTaken(sameName.name);
  const renamed = data.name !== current.name;

  try {
    await prisma.$transaction([
      prisma.complaintCategory.update({
        where: { id },
        data: { ...data, sortOrder: data.sortOrder ?? current.sortOrder },
      }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "ComplaintCategory",
        entityId: id,
        description: `Mengubah kategori komplain ${data.name}${renamed ? ` (sebelumnya ${current.name})` : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }

  revalidateCategories();
  return { ok: true, id };
}

/** Hapus kategori. Ditolak jika sudah dipakai tiket komplain: sarankan nonaktifkan. */
export async function deleteComplaintCategoryAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const category = await prisma.complaintCategory.findUnique({
    where: { id },
    select: { name: true, _count: { select: { complaints: true } } },
  });
  if (!category) return { ok: false, error: "Kategori tidak ditemukan." };
  if (category._count.complaints > 0) {
    return {
      ok: false,
      error: `Kategori ${category.name} sudah dipakai ${category._count.complaints} tiket komplain. Nonaktifkan saja agar tidak bisa dipilih lagi.`,
    };
  }

  await prisma.$transaction([
    prisma.complaintCategory.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "ComplaintCategory",
      entityId: id,
      description: `Menghapus kategori komplain ${category.name}`,
    }),
  ]);

  revalidateCategories();
  return { ok: true };
}
