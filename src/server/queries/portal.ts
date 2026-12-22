import type { InvoiceItemType, InvoiceStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ANNOUNCEMENT_ORDER, liveAnnouncementWhere } from "@/server/queries/announcements";
import { invoiceDisplayStatus, isOpenInvoice } from "@/lib/utils/billing";
import { daysBetween, dbDateToIso, todayIso, wibDateIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";

const toIso = (d: Date | null) => (d ? dbDateToIso(d) : null);

/** Hari menuju jatuh tempo tagihan yang belum lunas (negatif = terlambat); selain itu null */
const dueInDays = (status: InvoiceStatus, dueIso: string, today: string) =>
  isOpenInvoice(status) ? daysBetween(today, dueIso) : null;

/** Tagihan sewa: "Sewa Desember 2026". Tagihan lain: rincian pertama (+ jumlah rincian lainnya). */
function invoiceTitle(inv: { periodStart: Date | null; items: { description: string }[]; _count: { items: number } }) {
  if (inv.periodStart) return `Sewa ${formatDate(dbDateToIso(inv.periodStart), { month: "long", year: "numeric" })}`;
  const first = inv.items[0]?.description ?? "Tagihan";
  const more = inv._count.items - 1;
  return more > 0 ? `${first} +${more} lainnya` : first;
}

/** Draf belum terlihat oleh penghuni */
const VISIBLE_TO_TENANT = { not: "DRAFT" } as const;

/** Pembayaran yang dikirim penghuni sendiri dari portal (bukan dicatat admin) ditandai log ini */
export const TENANT_SUBMIT_ACTION = "SUBMIT_PAYMENT";

// ----------------------------------------------------------------------------
//  Beranda
// ----------------------------------------------------------------------------

/** Data untuk Beranda Portal Penghuni */
export async function getTenantHome(userId: string) {
  const now = new Date();
  const invoiceSelect = {
    id: true,
    status: true,
    periodStart: true,
    issueDate: true,
    dueDate: true,
    total: true,
    amountPaid: true,
    _count: { select: { payments: { where: { status: "AWAITING_VERIFICATION" as const } } } },
  };

  const [announcements, lease, invoice, complaints] = await Promise.all([
    prisma.announcement.findMany({
      where: liveAnnouncementWhere(now),
      orderBy: ANNOUNCEMENT_ORDER,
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
      select: invoiceSelect,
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
    // Draf belum terbit & tagihan yang dibatalkan tidak ditampilkan di Beranda
    (await prisma.invoice.findFirst({
      where: { tenantId: userId, status: { notIn: ["DRAFT", "VOID"] } },
      orderBy: { issueDate: "desc" },
      select: invoiceSelect,
    }));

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
      outstanding: Math.max(latestInvoice.total - latestInvoice.amountPaid, 0),
      total: latestInvoice.total,
      status: invoiceDisplayStatus(latestInvoice.status, dbDateToIso(latestInvoice.dueDate), todayIso()),
      awaitingVerification: latestInvoice._count.payments > 0,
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

// ----------------------------------------------------------------------------
//  Tagihan Saya
// ----------------------------------------------------------------------------

export type TenantInvoiceRow = {
  id: string;
  invoiceNumber: string;
  title: string;
  /** Status tampilan: belum lunas + lewat jatuh tempo = Terlambat */
  status: InvoiceStatus;
  roomCode: string | null;
  dueDate: string;
  dueInDays: number | null;
  total: number;
  amountPaid: number;
  outstanding: number;
  paidAt: string | null;
  /** Ada konfirmasi pembayaran yang sedang diperiksa admin */
  awaitingVerification: boolean;
};

export type TenantInvoiceList = {
  /** Belum lunas, jatuh tempo terdekat di atas */
  open: TenantInvoiceRow[];
  /** Lunas & dibatalkan, terbaru di atas */
  history: TenantInvoiceRow[];
  totalOutstanding: number;
};

export async function getTenantInvoices(userId: string): Promise<TenantInvoiceList> {
  const today = todayIso();
  const invoices = await prisma.invoice.findMany({
    where: { tenantId: userId, status: VISIBLE_TO_TENANT },
    orderBy: [{ issueDate: "desc" }, { invoiceNumber: "desc" }],
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      periodStart: true,
      dueDate: true,
      total: true,
      amountPaid: true,
      paidAt: true,
      lease: { select: { room: { select: { code: true } } } },
      items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 1, select: { description: true } },
      _count: { select: { items: true, payments: { where: { status: "AWAITING_VERIFICATION" } } } },
    },
  });

  const rows = invoices.map((inv): TenantInvoiceRow => {
    const dueDate = dbDateToIso(inv.dueDate);
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      title: invoiceTitle(inv),
      status: invoiceDisplayStatus(inv.status, dueDate, today),
      roomCode: inv.lease?.room.code ?? null,
      dueDate,
      dueInDays: dueInDays(inv.status, dueDate, today),
      total: inv.total,
      amountPaid: inv.amountPaid,
      outstanding: Math.max(inv.total - inv.amountPaid, 0),
      paidAt: inv.paidAt?.toISOString() ?? null,
      awaitingVerification: inv._count.payments > 0,
    };
  });

  const open = rows.filter((r) => isOpenInvoice(r.status)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return {
    open,
    history: rows.filter((r) => !isOpenInvoice(r.status)),
    totalOutstanding: open.reduce((sum, r) => sum + r.outstanding, 0),
  };
}

export type TenantPayment = {
  id: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  /** Tanggal bayar / transfer (WIB) */
  date: string;
  senderBankName: string | null;
  senderAccountName: string | null;
  proofUrl: string | null;
  rejectionReason: string | null;
  /** Konfirmasi yang dikirim penghuni sendiri & belum diperiksa → boleh dibatalkan */
  cancellable: boolean;
};

export type TenantInvoiceDetail = Omit<TenantInvoiceRow, "awaitingVerification"> & {
  roomTypeName: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  issueDate: string;
  subtotal: number;
  lateFee: number;
  discount: number;
  notes: string | null;
  items: { id: string; type: InvoiceItemType; description: string; quantity: number; unitPrice: number; amount: number }[];
  payments: TenantPayment[];
  /** Masih bisa dibayar (terbit, belum lunas) */
  payable: boolean;
  /** Konfirmasi yang sedang diperiksa admin; selama ada, penghuni tidak bisa mengirim konfirmasi baru */
  awaitingPayment: TenantPayment | null;
};

/** Hanya tagihan milik penghuni itu sendiri & sudah terbit; selain itu null (→ 404) */
export async function getTenantInvoiceDetail(userId: string, id: string): Promise<TenantInvoiceDetail | null> {
  const inv = await prisma.invoice.findFirst({
    where: { id, tenantId: userId, status: VISIBLE_TO_TENANT },
    include: {
      lease: { select: { room: { select: { code: true, roomType: { select: { name: true } } } } } },
      items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      payments: { orderBy: { createdAt: "desc" } },
      _count: { select: { items: true } },
    },
  });
  if (!inv) return null;

  // Konfirmasi yang dikirim penghuni ini dari portal (pembayaran yang dicatat admin tidak bisa ia batalkan)
  const submitted = await prisma.activityLog.findMany({
    where: {
      action: TENANT_SUBMIT_ACTION,
      entityType: "Payment",
      actorId: userId,
      entityId: { in: inv.payments.map((p) => p.id) },
    },
    select: { entityId: true },
  });
  const ownSubmissions = new Set(submitted.map((l) => l.entityId));

  const today = todayIso();
  const dueDate = dbDateToIso(inv.dueDate);
  const status = invoiceDisplayStatus(inv.status, dueDate, today);
  const outstanding = Math.max(inv.total - inv.amountPaid, 0);

  const payments = inv.payments.map(
    (p): TenantPayment => ({
      id: p.id,
      amount: p.amount,
      method: p.method,
      status: p.status,
      date: wibDateIso(p.transferDate ?? p.paidAt ?? p.createdAt),
      senderBankName: p.senderBankName,
      senderAccountName: p.senderAccountName,
      proofUrl: p.proofUrl,
      rejectionReason: p.rejectionReason,
      cancellable: p.status === "AWAITING_VERIFICATION" && ownSubmissions.has(p.id),
    }),
  );

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    title: invoiceTitle(inv),
    status,
    roomCode: inv.lease?.room.code ?? null,
    roomTypeName: inv.lease?.room.roomType.name ?? null,
    periodStart: toIso(inv.periodStart),
    periodEnd: toIso(inv.periodEnd),
    issueDate: dbDateToIso(inv.issueDate),
    dueDate,
    dueInDays: dueInDays(inv.status, dueDate, today),
    subtotal: inv.subtotal,
    lateFee: inv.lateFee,
    discount: inv.discount,
    total: inv.total,
    amountPaid: inv.amountPaid,
    outstanding,
    paidAt: inv.paidAt?.toISOString() ?? null,
    notes: inv.notes,
    items: inv.items.map((i) => ({
      id: i.id,
      type: i.type,
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      amount: i.amount,
    })),
    payments,
    payable: isOpenInvoice(status) && outstanding > 0,
    awaitingPayment: payments.find((p) => p.status === "AWAITING_VERIFICATION") ?? null,
  };
}
