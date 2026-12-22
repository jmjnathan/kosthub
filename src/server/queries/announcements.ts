import type { Prisma } from "@prisma/client";
import type { AnnouncementState } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import { wibDateIso } from "@/lib/utils/date";
import type { AnnouncementFormValues } from "@/lib/validations/announcement";

/** Pengumuman yang sedang tayang untuk penghuni (Beranda & halaman Pengumuman portal) */
export const liveAnnouncementWhere = (now: Date): Prisma.AnnouncementWhereInput => ({
  isPublished: true,
  publishedAt: { lte: now },
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});

export const ANNOUNCEMENT_ORDER: Prisma.AnnouncementOrderByWithRelationInput[] = [{ isPinned: "desc" }, { publishedAt: "desc" }];

/** expiresAt = awal hari setelah hari terakhir tampil → kembalikan hari terakhirnya */
const lastDayIso = (expiresAt: Date | null) => (expiresAt ? wibDateIso(new Date(expiresAt.getTime() - 1)) : null);

export type AnnouncementRow = {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  state: AnnouncementState;
  startDate: string;
  endDate: string | null;
  author: string | null;
};

export async function getAnnouncementRows(): Promise<AnnouncementRow[]> {
  const now = new Date();
  const rows = await prisma.announcement.findMany({
    orderBy: ANNOUNCEMENT_ORDER,
    include: { author: { select: { name: true, username: true } } },
  });
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    content: a.content,
    isPinned: a.isPinned,
    state: !a.isPublished ? "DRAFT" : a.expiresAt && a.expiresAt <= now ? "ENDED" : a.publishedAt > now ? "SCHEDULED" : "LIVE",
    startDate: wibDateIso(a.publishedAt),
    endDate: lastDayIso(a.expiresAt),
    author: a.author ? (a.author.name ?? a.author.username) : null,
  }));
}

export async function getAnnouncementForEdit(id: string): Promise<{ id: string; values: AnnouncementFormValues } | null> {
  const a = await prisma.announcement.findUnique({ where: { id } });
  if (!a) return null;
  return {
    id: a.id,
    values: {
      title: a.title,
      content: a.content,
      startDate: wibDateIso(a.publishedAt),
      endDate: lastDayIso(a.expiresAt) ?? "",
      isPinned: a.isPinned,
      isPublished: a.isPublished,
      notify: false,
    },
  };
}

export async function getLiveAnnouncements() {
  const rows = await prisma.announcement.findMany({ where: liveAnnouncementWhere(new Date()), orderBy: ANNOUNCEMENT_ORDER });
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    content: a.content,
    isPinned: a.isPinned,
    date: wibDateIso(a.publishedAt),
  }));
}
