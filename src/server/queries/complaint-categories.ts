import { toActiveStatus, type ActiveStatus } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import type { ComplaintCategoryFormValues } from "@/lib/validations/complaint-category";

export type ComplaintCategoryRow = {
  id: string;
  name: string;
  icon: string | null;
  /** Jumlah tiket komplain dengan kategori ini */
  complaintCount: number;
  sortOrder: number;
  status: ActiveStatus;
};

export async function getComplaintCategoryRows(): Promise<ComplaintCategoryRow[]> {
  const categories = await prisma.complaintCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { complaints: true } } },
  });
  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    complaintCount: c._count.complaints,
    sortOrder: c.sortOrder,
    status: toActiveStatus(c.isActive),
  }));
}

export async function getComplaintCategoryForEdit(
  id: string,
): Promise<{ id: string; name: string; values: ComplaintCategoryFormValues } | null> {
  const c = await prisma.complaintCategory.findUnique({ where: { id } });
  if (!c) return null;
  return { id: c.id, name: c.name, values: { name: c.name, icon: c.icon, sortOrder: c.sortOrder, isActive: c.isActive } };
}
