import { toActiveStatus, type ActiveStatus } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import type { HouseRuleFormValues } from "@/lib/validations/house-rule";

export type HouseRuleRow = {
  id: string;
  /** Nomor urut tampil (1, 2, 3, …) sesuai urutan */
  number: number;
  title: string;
  content: string;
  status: ActiveStatus;
};

export async function getHouseRuleRows(): Promise<HouseRuleRow[]> {
  const rules = await prisma.houseRule.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return rules.map((r, i) => ({
    id: r.id,
    number: i + 1,
    title: r.title,
    content: r.content,
    status: toActiveStatus(r.isActive),
  }));
}

export async function getHouseRuleForEdit(id: string): Promise<{ id: string; title: string; values: HouseRuleFormValues } | null> {
  const r = await prisma.houseRule.findUnique({ where: { id } });
  if (!r) return null;
  return {
    id: r.id,
    title: r.title,
    values: { title: r.title, content: r.content, sortOrder: r.sortOrder, isActive: r.isActive },
  };
}
