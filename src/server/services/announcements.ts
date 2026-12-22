import { prisma } from "@/lib/prisma";
import { addDaysIso, todayIso, wibDateIso } from "@/lib/utils/date";
import { isLiveNow, type AnnouncementData } from "@/lib/validations/announcement";
import { logActivity } from "@/server/services/activity-log";
import { RuleError } from "@/server/services/rule-error";

const startOfDay = (iso: string) => new Date(`${iso}T00:00:00+07:00`);

/** Buat (id null) atau ubah pengumuman, lalu kabari penghuni jika diminta dan langsung tayang. */
export async function saveAnnouncement(adminId: string, id: string | null, data: AnnouncementData): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const current = id ? await tx.announcement.findUnique({ where: { id }, select: { publishedAt: true } }) : null;
    if (id && !current) throw new RuleError("Pengumuman tidak ditemukan atau sudah dihapus.");

    const columns = {
      title: data.title,
      content: data.content,
      isPinned: data.isPinned,
      isPublished: data.isPublished,
      // Tanggal mulai tidak diganti → jamnya dipertahankan, supaya urutan tampil tidak berubah
      publishedAt:
        current && wibDateIso(current.publishedAt) === data.startDate
          ? current.publishedAt
          : data.startDate === todayIso()
            ? new Date()
            : startOfDay(data.startDate),
      expiresAt: data.endDate ? startOfDay(addDaysIso(data.endDate, 1)) : null,
    };
    const saved = id
      ? await tx.announcement.update({ where: { id }, data: columns, select: { id: true } })
      : await tx.announcement.create({ data: { ...columns, authorId: adminId }, select: { id: true } });

    let notified = 0;
    if (data.notify && isLiveNow(data)) {
      const tenants = await tx.user.findMany({
        where: { role: "TENANT", isActive: true, leases: { some: { status: "ACTIVE" } } },
        select: { id: true },
      });
      const body = data.content.length > 140 ? `${data.content.slice(0, 139).trimEnd()}…` : data.content;
      const { count } = await tx.notification.createMany({
        data: tenants.map((t) => ({ userId: t.id, type: "ANNOUNCEMENT", title: data.title, body, link: "/portal/pengumuman" })),
      });
      notified = count;
    }
    await logActivity(
      {
        actorId: adminId,
        action: id ? "UPDATE" : "CREATE",
        entityType: "Announcement",
        entityId: saved.id,
        description: `${id ? "Mengubah" : "Membuat"} pengumuman "${data.title}"${notified > 0 ? ` (dikirim ke ${notified} penghuni)` : ""}`,
      },
      tx,
    );
    return saved.id;
  });
}
