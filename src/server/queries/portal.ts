import { prisma } from "@/lib/prisma";

/** Data untuk Beranda Portal Penghuni */
export async function getTenantHome(userId: string) {
  const now = new Date();

  const [announcements, lease, invoice, complaints] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        isPublished: true,
        publishedAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      take: 3,
      select: { id: true, title: true, content: true },
    }),
    prisma.lease.findFirst({
      where: { tenantId: userId, status: "ACTIVE" },
      orderBy: { startDate: "desc" },
      include: { room: { include: { roomType: { select: { name: true } } } } },
    }),
    // Tagihan aktif: yang belum lunas paling awal jatuh tempo, atau yang terbaru
    prisma.invoice.findFirst({
      where: { tenantId: userId, status: { in: ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] } },
      orderBy: { dueDate: "asc" },
    }),
    prisma.complaint.findMany({
      where: { reporterId: userId },
      orderBy: { updatedAt: "desc" },
      take: 3,
      include: { room: { select: { code: true } } },
    }),
  ]);

  const latestInvoice =
    invoice ??
    (await prisma.invoice.findFirst({ where: { tenantId: userId }, orderBy: { issueDate: "desc" } }));

  return {
    announcements,
    lease: lease && {
      roomCode: lease.room.code,
      roomTypeName: lease.room.roomType.name,
      status: lease.status,
      endDate: lease.endDate.toISOString(),
    },
    invoice: latestInvoice && {
      id: latestInvoice.id,
      periodStart: latestInvoice.periodStart?.toISOString() ?? null,
      issueDate: latestInvoice.issueDate.toISOString(),
      dueDate: latestInvoice.dueDate.toISOString(),
      outstanding: latestInvoice.total - latestInvoice.amountPaid,
      total: latestInvoice.total,
      status: latestInvoice.status,
    },
    complaints: complaints.map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      roomCode: c.room?.code ?? null,
    })),
  };
}

export type TenantHome = Awaited<ReturnType<typeof getTenantHome>>;
