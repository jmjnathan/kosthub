import type { InvoiceItemType, InvoiceStatus, LeaseStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  billingPeriod,
  currentPeriodIndex,
  invoiceDisplayStatus,
  isOpenInvoice,
  periodIndexForMonth,
  type BillingPeriod,
} from "@/lib/utils/billing";
import { daysBetween, dbDateToIso, todayIso } from "@/lib/utils/date";
import type { InvoiceFormValues, InvoiceItemTypeValue } from "@/lib/validations/invoice";
import { invoiceRules, type InvoiceRules } from "@/server/services/invoices";

const toIso = (d: Date | null) => (d ? dbDateToIso(d) : null);
const userName = (u: { name: string | null; username: string | null; email: string }) => u.name ?? u.username ?? u.email;

/** Hari menuju jatuh tempo untuk tagihan yang belum lunas (negatif = terlambat); selain itu null */
const dueInDays = (status: InvoiceStatus, dueIso: string, today: string) =>
  isOpenInvoice(status) ? daysBetween(today, dueIso) : null;

/** Data ringkas yang dipakai tombol aksi tagihan (tabel & halaman detail) */
export type InvoiceActionTarget = InvoiceRules & {
  id: string;
  invoiceNumber: string;
  /** Status tampilan: belum lunas + lewat jatuh tempo = Terlambat */
  status: InvoiceStatus;
  tenantName: string;
  total: number;
};

// ----------------------------------------------------------------------------
//  Admin — tabel Tagihan
// ----------------------------------------------------------------------------

/** RENT = tagihan sewa satu periode, OTHER = tagihan lain (perbaikan, denda, deposit, dll) */
export type InvoiceKind = "RENT" | "OTHER";

export type InvoiceRow = InvoiceActionTarget & {
  tenantId: string;
  roomCode: string | null;
  contractNumber: string | null;
  kind: InvoiceKind;
  periodStart: string | null;
  periodEnd: string | null;
  /** "YYYY-MM" dari awal periode (tagihan lain: tanggal terbit), untuk filter bulan */
  month: string;
  issueDate: string;
  dueDate: string;
  dueInDays: number | null;
  amountPaid: number;
  outstanding: number;
};

export async function getInvoiceRows(): Promise<InvoiceRow[]> {
  const today = todayIso();
  const invoices = await prisma.invoice.findMany({
    orderBy: [{ issueDate: "desc" }, { invoiceNumber: "desc" }],
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      periodStart: true,
      periodEnd: true,
      issueDate: true,
      dueDate: true,
      total: true,
      amountPaid: true,
      tenant: { select: { id: true, name: true, username: true, email: true } },
      lease: { select: { contractNumber: true, room: { select: { code: true } } } },
      payments: { select: { status: true } },
    },
  });

  return invoices.map((inv) => {
    const dueDate = dbDateToIso(inv.dueDate);
    const issueDate = dbDateToIso(inv.issueDate);
    const periodStart = toIso(inv.periodStart);
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: invoiceDisplayStatus(inv.status, dueDate, today),
      tenantId: inv.tenant.id,
      tenantName: userName(inv.tenant),
      roomCode: inv.lease?.room.code ?? null,
      contractNumber: inv.lease?.contractNumber ?? null,
      kind: periodStart ? "RENT" : "OTHER",
      periodStart,
      periodEnd: toIso(inv.periodEnd),
      month: (periodStart ?? issueDate).slice(0, 7),
      issueDate,
      dueDate,
      dueInDays: dueInDays(inv.status, dueDate, today),
      total: inv.total,
      amountPaid: inv.amountPaid,
      outstanding: Math.max(inv.total - inv.amountPaid, 0),
      ...invoiceRules(inv),
    };
  });
}

// ----------------------------------------------------------------------------
//  Admin — form Buat / Ubah Tagihan
// ----------------------------------------------------------------------------

export type InvoiceLeaseOption = {
  id: string;
  contractNumber: string;
  status: LeaseStatus;
  tenantName: string;
  roomCode: string;
  monthlyRent: number;
  /** Periode sewa berikutnya yang belum ditagih; null jika kontrak sudah berakhir / sudah tertagih semua */
  nextPeriod: BillingPeriod | null;
};

/** Kontrak berjalan dulu, lalu riwayat (untuk tagihan susulan setelah penghuni keluar) */
const LEASE_ORDER: Record<LeaseStatus, number> = { ACTIVE: 0, PENDING: 1, ENDED: 2, TERMINATED: 3 };

/**
 * Periode berikutnya setelah tagihan sewa terakhir kontrak. Belum pernah ditagih → periode yang
 * sedang berjalan hari ini (atau periode pertama jika kontrak belum mulai).
 */
function nextUnbilledPeriod(
  lease: { status: LeaseStatus; startDate: Date; endDate: Date; autoRenew: boolean; billingDay: number },
  lastPeriodStart: Date | null,
  today: string,
): BillingPeriod | null {
  if (lease.status !== "ACTIVE" && lease.status !== "PENDING") return null;
  const terms = { startDate: dbDateToIso(lease.startDate), billingDay: lease.billingDay };
  const index = lastPeriodStart
    ? Math.max(periodIndexForMonth(terms.startDate, dbDateToIso(lastPeriodStart)) + 1, 0)
    : currentPeriodIndex(terms, today);
  const period = billingPeriod(terms, index);
  if (!lease.autoRenew && period.start > dbDateToIso(lease.endDate)) return null;
  return period;
}

export async function getInvoiceLeaseOptions(): Promise<InvoiceLeaseOption[]> {
  const today = todayIso();
  const leases = await prisma.lease.findMany({
    orderBy: { contractNumber: "desc" },
    select: {
      id: true,
      contractNumber: true,
      status: true,
      startDate: true,
      endDate: true,
      autoRenew: true,
      monthlyRent: true,
      billingDay: true,
      tenant: { select: { name: true, username: true, email: true } },
      room: { select: { code: true } },
      invoices: {
        where: { periodStart: { not: null } },
        orderBy: { periodStart: "desc" },
        take: 1,
        select: { periodStart: true },
      },
    },
  });

  return leases
    .map((l) => ({
      id: l.id,
      contractNumber: l.contractNumber,
      status: l.status,
      tenantName: userName(l.tenant),
      roomCode: l.room.code,
      monthlyRent: l.monthlyRent,
      nextPeriod: nextUnbilledPeriod(l, l.invoices[0]?.periodStart ?? null, today),
    }))
    .sort((a, b) => LEASE_ORDER[a.status] - LEASE_ORDER[b.status]);
}

export type InvoiceEditData = {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  /** Sudah terbit: kontrak (penghuni) tidak bisa diganti lagi */
  leaseLocked: boolean;
  values: InvoiceFormValues;
};

/** Hanya tagihan yang masih boleh diubah (lihat invoiceRules); selain itu null */
export async function getInvoiceForEdit(id: string): Promise<InvoiceEditData | null> {
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
      payments: { select: { status: true } },
    },
  });
  if (!inv || !invoiceRules(inv).editable) return null;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    status: inv.status,
    leaseLocked: inv.status !== "DRAFT",
    values: {
      leaseId: inv.leaseId ?? "",
      issueDate: dbDateToIso(inv.issueDate),
      dueDate: dbDateToIso(inv.dueDate),
      periodStart: toIso(inv.periodStart) ?? "",
      periodEnd: toIso(inv.periodEnd) ?? "",
      items: inv.items.map((i) => ({
        key: i.id,
        type: i.type as InvoiceItemTypeValue,
        description: i.description,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      notes: inv.notes ?? "",
      publish: inv.status !== "DRAFT",
    },
  };
}

// ----------------------------------------------------------------------------
//  Admin — halaman Detail Tagihan
// ----------------------------------------------------------------------------

export type InvoiceDetail = InvoiceActionTarget & {
  tenant: { id: string; name: string; phone: string | null; email: string };
  lease: { id: string; contractNumber: string; roomCode: string; typeName: string } | null;
  periodStart: string | null;
  periodEnd: string | null;
  issueDate: string;
  dueDate: string;
  dueInDays: number | null;
  subtotal: number;
  lateFee: number;
  discount: number;
  amountPaid: number;
  outstanding: number;
  paidAt: string | null;
  isAutoGenerated: boolean;
  notes: string | null;
  createdAt: string;
  /** Alasan pembatalan (dari log aktivitas) */
  voidReason: string | null;
  items: {
    id: string;
    type: InvoiceItemType;
    description: string;
    quantity: number;
    unitPrice: number;
    amount: number;
  }[];
  payments: {
    id: string;
    amount: number;
    method: PaymentMethod;
    status: PaymentStatus;
    /** Tanggal bayar; belum ada → tanggal dibuat */
    date: string;
  }[];
};

export async function getInvoiceDetail(id: string): Promise<InvoiceDetail | null> {
  const [inv, voidLog] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: {
        tenant: { select: { id: true, name: true, username: true, email: true, phone: true } },
        lease: {
          select: { id: true, contractNumber: true, room: { select: { code: true, roomType: { select: { name: true } } } } },
        },
        items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
        payments: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.activityLog.findFirst({
      where: { entityType: "Invoice", entityId: id, action: "VOID" },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    }),
  ]);
  if (!inv) return null;

  const today = todayIso();
  const dueDate = dbDateToIso(inv.dueDate);
  const reason = (voidLog?.metadata as { reason?: unknown } | null)?.reason;
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    status: invoiceDisplayStatus(inv.status, dueDate, today),
    tenantName: userName(inv.tenant),
    total: inv.total,
    ...invoiceRules(inv),
    tenant: { id: inv.tenant.id, name: userName(inv.tenant), phone: inv.tenant.phone, email: inv.tenant.email },
    lease: inv.lease && {
      id: inv.lease.id,
      contractNumber: inv.lease.contractNumber,
      roomCode: inv.lease.room.code,
      typeName: inv.lease.room.roomType.name,
    },
    periodStart: toIso(inv.periodStart),
    periodEnd: toIso(inv.periodEnd),
    issueDate: dbDateToIso(inv.issueDate),
    dueDate,
    dueInDays: dueInDays(inv.status, dueDate, today),
    subtotal: inv.subtotal,
    lateFee: inv.lateFee,
    discount: inv.discount,
    amountPaid: inv.amountPaid,
    outstanding: Math.max(inv.total - inv.amountPaid, 0),
    paidAt: inv.paidAt?.toISOString() ?? null,
    isAutoGenerated: inv.isAutoGenerated,
    notes: inv.notes,
    createdAt: inv.createdAt.toISOString(),
    voidReason: inv.status === "VOID" && typeof reason === "string" ? reason : null,
    items: inv.items.map((i) => ({
      id: i.id,
      type: i.type,
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      amount: i.amount,
    })),
    payments: inv.payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      method: p.method,
      status: p.status,
      date: (p.paidAt ?? p.createdAt).toISOString(),
    })),
  };
}
