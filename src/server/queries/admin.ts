import { prisma } from "@/lib/prisma";
import { todayIso } from "@/lib/utils/date";
import { getMonthlyFinance } from "@/server/queries/finance";

const OPEN_INVOICE = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] as const;

/** Angka untuk 4 kartu ringkasan di atas dashboard admin */
export async function getAdminStats() {
  const month = todayIso().slice(0, 7);

  const [totalRooms, occupiedRooms, revenue, unpaidInvoices, openComplaints] = await Promise.all([
    prisma.room.count({ where: { deletedAt: null } }),
    prisma.room.count({ where: { deletedAt: null, status: "OCCUPIED" } }),
    getMonthlyFinance(month, month), // angka yang sama dengan Laporan Laba-Rugi
    prisma.invoice.count({ where: { status: { in: [...OPEN_INVOICE] } } }),
    prisma.complaint.count({ where: { status: { not: "RESOLVED" } } }),
  ]);

  return {
    totalRooms,
    occupiedRooms,
    revenueThisMonth: revenue[0].totalIncome,
    unpaidInvoices,
    openComplaints,
  };
}

export type AdminStats = Awaited<ReturnType<typeof getAdminStats>>;

/** Panel dashboard: tagihan belum lunas yang paling dekat jatuh tempo */
export async function getDueInvoices(limit = 5) {
  const rows = await prisma.invoice.findMany({
    where: { status: { in: [...OPEN_INVOICE] } },
    orderBy: { dueDate: "asc" },
    take: limit,
    include: { tenant: { select: { name: true } }, lease: { select: { room: { select: { code: true } } } } },
  });
  return rows.map((i) => ({
    id: i.id,
    invoiceNumber: i.invoiceNumber,
    tenantName: i.tenant.name ?? "-",
    roomCode: i.lease?.room.code ?? "-",
    outstanding: i.total - i.amountPaid,
    dueDate: i.dueDate.toISOString(),
    status: i.status,
  }));
}

/** Panel dashboard: komplain yang belum selesai */
export async function getOpenComplaints(limit = 5) {
  const rows = await prisma.complaint.findMany({
    where: { status: { not: "RESOLVED" } },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
    take: limit,
    include: { room: { select: { code: true } }, category: { select: { name: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    ticketNumber: c.ticketNumber,
    title: c.title,
    roomCode: c.room?.code ?? "-",
    category: c.category.name,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
  }));
}
