import type { ComplaintPriority, ComplaintStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { COMPLAINT_PRIORITIES } from "@/lib/validations/complaint";

type PersonName = { name: string | null; username: string | null; email: string | null };
const personSelect = { name: true, username: true, email: true } as const;
const personName = (u: PersonName) => u.name ?? u.username ?? u.email ?? "-";

export type ComplaintEvent = {
  id: string;
  /** Status baru; null = komentar biasa */
  toStatus: ComplaintStatus | null;
  note: string | null;
  author: string;
  /** Ditulis pengelola (bukan penghuni pelapor) */
  byStaff: boolean;
  createdAt: string;
};

export type ComplaintPhotoItem = { id: string; url: string };

const detailInclude = {
  category: { select: { name: true, icon: true } },
  room: { select: { id: true, code: true } },
  photos: { orderBy: { createdAt: "asc" }, select: { id: true, url: true } },
  updates: { orderBy: { createdAt: "asc" }, include: { author: { select: personSelect } } },
} satisfies Prisma.ComplaintInclude;

type WithUpdates = Prisma.ComplaintGetPayload<{ include: typeof detailInclude }>;

/** `forTenant`: nama admin disamarkan menjadi "Pengelola" */
const toEvents = (c: WithUpdates, forTenant: boolean): ComplaintEvent[] =>
  c.updates.map((u) => {
    const byStaff = u.authorId !== c.reporterId;
    return {
      id: u.id,
      toStatus: u.toStatus,
      note: u.note,
      author: byStaff && forTenant ? "Pengelola" : u.author ? personName(u.author) : "Pengguna terhapus",
      byStaff,
      createdAt: u.createdAt.toISOString(),
    };
  });

// ----------------------------------------------------------------------------
//  Admin
// ----------------------------------------------------------------------------

/** Data yang dipakai tombol Proses / Selesaikan / Buka Lagi (tabel & halaman detail) */
export type ComplaintActionTarget = {
  id: string;
  ticketNumber: string;
  title: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  assigneeId: string | null;
};

export type ComplaintRow = ComplaintActionTarget & {
  reporterId: string;
  reporterName: string;
  roomCode: string | null;
  category: string;
  assigneeName: string | null;
  createdAt: string;
};

const STATUS_ORDER: Record<ComplaintStatus, number> = { SUBMITTED: 0, IN_PROGRESS: 1, RESOLVED: 2 };

/** Yang belum selesai tampil di atas, lalu prioritas tertinggi, lalu yang paling lama menunggu */
export async function getComplaintRows(): Promise<ComplaintRow[]> {
  const rows = await prisma.complaint.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      reporter: { select: personSelect },
      assignee: { select: personSelect },
      room: { select: { code: true } },
      category: { select: { name: true } },
    },
  });
  const rank = (p: ComplaintPriority) => COMPLAINT_PRIORITIES.indexOf(p);
  return rows
    .map((c) => ({
      id: c.id,
      ticketNumber: c.ticketNumber,
      title: c.title,
      status: c.status,
      priority: c.priority,
      assigneeId: c.assigneeId,
      reporterId: c.reporterId,
      reporterName: personName(c.reporter),
      roomCode: c.room?.code ?? null,
      category: c.category.name,
      assigneeName: c.assignee ? personName(c.assignee) : null,
      createdAt: c.createdAt.toISOString(),
    }))
    .sort((a, b) => {
      const closed = Number(a.status === "RESOLVED") - Number(b.status === "RESOLVED");
      if (closed !== 0) return closed;
      if (a.status === "RESOLVED") return b.createdAt.localeCompare(a.createdAt); // riwayat: terbaru dulu
      return rank(b.priority) - rank(a.priority) || STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.createdAt.localeCompare(b.createdAt);
    });
}

export type AdminOption = { value: string; label: string };

/** Pilihan penanggung jawab: semua admin aktif */
export async function getAdminOptions(): Promise<AdminOption[]> {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, ...personSelect },
  });
  return admins.map((a) => ({ value: a.id, label: personName(a) }));
}

export async function getComplaintDetail(id: string) {
  const c = await prisma.complaint.findUnique({
    where: { id },
    include: {
      ...detailInclude,
      reporter: { select: { id: true, phone: true, ...personSelect } },
      assignee: { select: personSelect },
    },
  });
  if (!c) return null;
  return {
    id: c.id,
    ticketNumber: c.ticketNumber,
    title: c.title,
    description: c.description,
    status: c.status,
    priority: c.priority,
    assigneeId: c.assigneeId,
    assigneeName: c.assignee ? personName(c.assignee) : null,
    category: c.category.name,
    room: c.room,
    reporter: { id: c.reporter.id, name: personName(c.reporter), phone: c.reporter.phone },
    createdAt: c.createdAt.toISOString(),
    resolvedAt: c.resolvedAt?.toISOString() ?? null,
    rating: c.rating,
    photos: c.photos satisfies ComplaintPhotoItem[],
    events: toEvents(c, false),
  };
}

// ----------------------------------------------------------------------------
//  Portal penghuni
// ----------------------------------------------------------------------------

export type TenantComplaintRow = {
  id: string;
  ticketNumber: string;
  title: string;
  category: string;
  status: ComplaintStatus;
  createdAt: string;
  /** Selesai tapi belum diberi bintang */
  needsRating: boolean;
};

export async function getTenantComplaints(userId: string) {
  const rows = await prisma.complaint.findMany({
    where: { reporterId: userId },
    orderBy: { updatedAt: "desc" },
    include: { category: { select: { name: true } } },
  });
  const items: TenantComplaintRow[] = rows.map((c) => ({
    id: c.id,
    ticketNumber: c.ticketNumber,
    title: c.title,
    category: c.category.name,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    needsRating: c.status === "RESOLVED" && c.rating === null,
  }));
  return { open: items.filter((c) => c.status !== "RESOLVED"), closed: items.filter((c) => c.status === "RESOLVED") };
}

/** Detail komplain milik penghuni ini; komplain orang lain → null (404) */
export async function getTenantComplaintDetail(userId: string, id: string) {
  const c = await prisma.complaint.findFirst({ where: { id, reporterId: userId }, include: detailInclude });
  if (!c) return null;
  const events = toEvents(c, true);
  return {
    id: c.id,
    ticketNumber: c.ticketNumber,
    title: c.title,
    description: c.description,
    status: c.status,
    category: c.category.name,
    roomCode: c.room?.code ?? null,
    createdAt: c.createdAt.toISOString(),
    rating: c.rating,
    photos: c.photos satisfies ComplaintPhotoItem[],
    events,
    /** Belum ditanggapi pengelola sama sekali (dicek ulang di cancelComplaint) */
    cancellable: c.status === "SUBMITTED" && events.every((e) => !e.byStaff),
  };
}

/** Data form komplain: kategori aktif + kamar dari kontrak aktif */
export async function getComplaintFormData(userId: string) {
  const [categories, lease] = await Promise.all([
    prisma.complaintCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
    prisma.lease.findFirst({
      where: { tenantId: userId, status: "ACTIVE" },
      orderBy: { startDate: "desc" },
      select: { room: { select: { code: true } } },
    }),
  ]);
  return { categories: categories.map((c) => ({ value: c.id, label: c.name })), roomCode: lease?.room.code ?? null };
}
