"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { announcementSchema, type AnnouncementFormValues } from "@/lib/validations/announcement";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { logActivity } from "@/server/services/activity-log";
import { saveAnnouncement } from "@/server/services/announcements";
import { runRule } from "@/server/services/rule-error";
import type { ActionResult, FormResult } from "@/types/action";

function revalidateAnnouncements() {
  revalidatePath("/admin/pengumuman");
  revalidatePath("/portal", "layout");
}

/** id null = pengumuman baru */
export async function saveAnnouncementAction(
  id: string | null,
  input: AnnouncementFormValues,
): Promise<FormResult<AnnouncementFormValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const result = await runRule<AnnouncementFormValues>(id ?? "", () => saveAnnouncement(admin.id, id, parsed.data));
  if (result.ok) revalidateAnnouncements();
  return result;
}

export async function deleteAnnouncementAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const a = await prisma.announcement.findUnique({ where: { id }, select: { title: true } });
  if (!a) return { ok: false, error: "Pengumuman tidak ditemukan." };
  await prisma.$transaction([
    prisma.announcement.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "Announcement",
      entityId: id,
      description: `Menghapus pengumuman "${a.title}"`,
    }),
  ]);
  revalidateAnnouncements();
  return { ok: true };
}
