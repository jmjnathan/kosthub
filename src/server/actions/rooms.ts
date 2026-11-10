"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult } from "@/types/action";

/** Soft delete kamar. Ditolak jika kamar masih punya kontrak aktif/menunggu. */
export async function deleteRoomAction(roomId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");

  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      code: true,
      deletedAt: true,
      leases: { where: { status: { in: ["ACTIVE", "PENDING"] } }, select: { id: true }, take: 1 },
    },
  });
  if (!room || room.deletedAt) return { ok: false, error: "Kamar tidak ditemukan." };
  if (room.leases.length > 0) return { ok: false, error: `Kamar ${room.code} masih memiliki kontrak aktif.` };

  await prisma.$transaction([
    prisma.room.update({ where: { id: roomId }, data: { deletedAt: new Date(), isPublished: false } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "Room",
      entityId: roomId,
      description: `Menghapus kamar ${room.code}`,
    }),
  ]);

  revalidatePath("/admin/kamar");
  revalidatePath("/");
  return { ok: true };
}
