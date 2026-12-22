"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { nextSortOrder, prisma } from "@/lib/prisma";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { houseRuleSchema, type HouseRuleFormValues } from "@/lib/validations/house-rule";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FormResult } from "@/types/action";

type HouseRuleResult = FormResult<HouseRuleFormValues>;

function revalidateHouseRules() {
  revalidatePath("/admin/master/aturan-kos");
  revalidatePath("/portal", "layout"); // aturan tampil untuk penghuni
}

export async function createHouseRuleAction(input: HouseRuleFormValues): Promise<HouseRuleResult> {
  const admin = await requireRole("ADMIN");
  const parsed = houseRuleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const created = await prisma.$transaction(async (tx) => {
    const sortOrder = data.sortOrder ?? nextSortOrder(await tx.houseRule.aggregate({ _max: { sortOrder: true } }));
    const rule = await tx.houseRule.create({ data: { ...data, sortOrder }, select: { id: true } });
    await logActivity(
      {
        actorId: admin.id,
        action: "CREATE",
        entityType: "HouseRule",
        entityId: rule.id,
        description: `Menambah aturan kos "${data.title}"`,
      },
      tx,
    );
    return rule;
  });

  revalidateHouseRules();
  return { ok: true, id: created.id };
}

export async function updateHouseRuleAction(id: string, input: HouseRuleFormValues): Promise<HouseRuleResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.houseRule.findUnique({ where: { id }, select: { sortOrder: true } });
  if (!current) return { ok: false, error: "Aturan tidak ditemukan atau sudah dihapus." };

  const parsed = houseRuleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  await prisma.$transaction([
    prisma.houseRule.update({ where: { id }, data: { ...data, sortOrder: data.sortOrder ?? current.sortOrder } }),
    logActivity({
      actorId: admin.id,
      action: "UPDATE",
      entityType: "HouseRule",
      entityId: id,
      description: `Mengubah aturan kos "${data.title}"`,
    }),
  ]);

  revalidateHouseRules();
  return { ok: true, id };
}

export async function deleteHouseRuleAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const rule = await prisma.houseRule.findUnique({ where: { id }, select: { title: true } });
  if (!rule) return { ok: false, error: "Aturan tidak ditemukan." };

  await prisma.$transaction([
    prisma.houseRule.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "HouseRule",
      entityId: id,
      description: `Menghapus aturan kos "${rule.title}"`,
    }),
  ]);

  revalidateHouseRules();
  return { ok: true };
}
