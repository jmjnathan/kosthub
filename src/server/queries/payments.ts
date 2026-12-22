import type { InvoiceStatus, PaymentGateway, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { invoiceDisplayStatus } from "@/lib/utils/billing";
import { dbDateToIso, todayIso, wibDateIso } from "@/lib/utils/date";
import type { ManualPaymentMethod, PaymentFormValues } from "@/lib/validations/payment";
import { PAYABLE_INVOICE_STATUSES, paymentRules, type PaymentRules } from "@/server/services/payments";

const userName = (u: { name: string | null; username: string | null; email: string }) => u.name ?? u.username ?? u.email;
const toIso = (d: Date | null) => (d ? dbDateToIso(d) : null);

/** Tanggal bayar (WIB): dibayar → tanggal transfer → tanggal dicatat */
const paymentDate = (p: { paidAt: Date | null; transferDate: Date | null; createdAt: Date }) =>
  wibDateIso(p.paidAt ?? p.transferDate ?? p.createdAt);

/** Data ringkas yang dipakai tombol aksi pembayaran (tabel & halaman detail) */
export type PaymentActionTarget = PaymentRules & {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  tenantName: string;
  amount: number;
  status: PaymentStatus;
  /** Sisa tagihan saat ini (batas atas jumlah yang bisa diverifikasi) */
  invoiceOutstanding: number;
};

// ----------------------------------------------------------------------------
//  Admin — tabel Pembayaran
// ----------------------------------------------------------------------------

export type PaymentRow = PaymentActionTarget & {
  tenantId: string;
  roomCode: string | null;
  method: PaymentMethod;
  /** "YYYY-MM-DD" (WIB) */
  date: string;
  /** "YYYY-MM" untuk filter bulan */
  month: string;
  senderBankName: string | null;
  senderAccountName: string | null;
  hasProof: boolean;
};

export async function getPaymentRows(): Promise<PaymentRow[]> {
  const payments = await prisma.payment.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      amount: true,
      method: true,
      status: true,
      paidAt: true,
      transferDate: true,
      createdAt: true,
      senderBankName: true,
      senderAccountName: true,
      proofUrl: true,
      payer: { select: { id: true, name: true, username: true, email: true } },
      invoice: {
        select: {
          id: true,
          invoiceNumber: true,
          total: true,
          amountPaid: true,
          lease: { select: { room: { select: { code: true } } } },
        },
      },
    },
  });

  return payments
    .map((p) => {
      const date = paymentDate(p);
      return {
        id: p.id,
        invoiceId: p.invoice.id,
        invoiceNumber: p.invoice.invoiceNumber,
        invoiceOutstanding: Math.max(p.invoice.total - p.invoice.amountPaid, 0),
        tenantId: p.payer.id,
        tenantName: userName(p.payer),
        roomCode: p.invoice.lease?.room.code ?? null,
        method: p.method,
        status: p.status,
        amount: p.amount,
        date,
        month: date.slice(0, 7),
        senderBankName: p.senderBankName,
        senderAccountName: p.senderAccountName,
        hasProof: Boolean(p.proofUrl),
        ...paymentRules(p),
      };
    })
    // Yang menunggu verifikasi selalu di atas, sisanya terbaru dulu
    .sort((a, b) => Number(b.verifiable) - Number(a.verifiable) || b.date.localeCompare(a.date));
}

// ----------------------------------------------------------------------------
//  Admin — form Catat / Ubah Pembayaran
// ----------------------------------------------------------------------------

export type PaymentInvoiceOption = {
  id: string;
  invoiceNumber: string;
  /** Status tampilan (belum lunas + lewat jatuh tempo = Terlambat) */
  status: InvoiceStatus;
  tenantName: string;
  roomCode: string | null;
  total: number;
  amountPaid: number;
  /** Batas jumlah pembayaran: sisa tagihan (mode Ubah: ditambah nominal pembayaran itu sendiri) */
  outstanding: number;
  dueDate: string;
  /** Pembayaran lain yang masih menunggu verifikasi untuk tagihan ini */
  awaitingCount: number;
};

/** Tagihan terbit yang belum lunas, jatuh tempo terdekat di atas */
export async function getPayableInvoiceOptions(): Promise<PaymentInvoiceOption[]> {
  const today = todayIso();
  const invoices = await prisma.invoice.findMany({
    where: { status: { in: [...PAYABLE_INVOICE_STATUSES] } },
    orderBy: [{ dueDate: "asc" }, { invoiceNumber: "asc" }],
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      total: true,
      amountPaid: true,
      dueDate: true,
      tenant: { select: { name: true, username: true, email: true } },
      lease: { select: { room: { select: { code: true } } } },
      _count: { select: { payments: { where: { status: "AWAITING_VERIFICATION" } } } },
    },
  });

  return invoices.map((inv) => {
    const dueDate = dbDateToIso(inv.dueDate);
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: invoiceDisplayStatus(inv.status, dueDate, today),
      tenantName: userName(inv.tenant),
      roomCode: inv.lease?.room.code ?? null,
      total: inv.total,
      amountPaid: inv.amountPaid,
      outstanding: Math.max(inv.total - inv.amountPaid, 0),
      dueDate,
      awaitingCount: inv._count.payments,
    };
  });
}

export type PaymentEditData = {
  id: string;
  status: PaymentStatus;
  values: PaymentFormValues;
  /** Tagihan pembayaran ini (tidak bisa diganti saat Ubah) */
  invoice: PaymentInvoiceOption;
  proof: { url: string } | null;
};

/** Hanya pembayaran yang masih boleh diubah (lihat paymentRules); selain itu null */
export async function getPaymentForEdit(id: string): Promise<PaymentEditData | null> {
  const p = await prisma.payment.findUnique({
    where: { id },
    include: {
      invoice: {
        include: {
          tenant: { select: { name: true, username: true, email: true } },
          lease: { select: { room: { select: { code: true } } } },
          _count: { select: { payments: { where: { status: "AWAITING_VERIFICATION", NOT: { id } } } } },
        },
      },
    },
  });
  if (!p || !paymentRules(p).editable) return null;

  const inv = p.invoice;
  const dueDate = dbDateToIso(inv.dueDate);
  // Nominal pembayaran ini sendiri sudah termasuk di amountPaid jika terverifikasi
  const ownShare = p.status === "VERIFIED" ? p.amount : 0;
  return {
    id: p.id,
    status: p.status,
    values: {
      invoiceId: inv.id,
      method: p.method as ManualPaymentMethod,
      amount: p.amount,
      paidDate: paymentDate(p),
      senderBankName: p.senderBankName ?? "",
      senderAccountName: p.senderAccountName ?? "",
      verified: p.status === "VERIFIED",
    },
    invoice: {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: invoiceDisplayStatus(inv.status, dueDate, todayIso()),
      tenantName: userName(inv.tenant),
      roomCode: inv.lease?.room.code ?? null,
      total: inv.total,
      amountPaid: inv.amountPaid,
      outstanding: Math.max(inv.total - inv.amountPaid + ownShare, 0),
      dueDate,
      awaitingCount: inv._count.payments,
    },
    proof: p.proofUrl ? { url: p.proofUrl } : null,
  };
}

// ----------------------------------------------------------------------------
//  Admin — halaman Detail Pembayaran
// ----------------------------------------------------------------------------

export type PaymentDetail = PaymentActionTarget & {
  method: PaymentMethod;
  date: string;
  transferDate: string | null;
  senderBankName: string | null;
  senderAccountName: string | null;
  proofUrl: string | null;
  gateway: {
    name: PaymentGateway | null;
    paymentType: string | null;
    orderId: string | null;
    transactionId: string | null;
  } | null;
  rejectionReason: string | null;
  /** Admin yang memverifikasi / menolak */
  reviewedBy: string | null;
  reviewedAt: string | null;
  /** Admin yang mencatat (dari log aktivitas); kosong = dikirim penghuni / gateway */
  recordedBy: string | null;
  createdAt: string;
  tenant: { id: string; name: string; phone: string | null };
  invoice: {
    id: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    periodStart: string | null;
    periodEnd: string | null;
    dueDate: string;
    total: number;
    amountPaid: number;
    outstanding: number;
    roomCode: string | null;
    contract: { id: string; number: string } | null;
  };
};

export async function getPaymentDetail(id: string): Promise<PaymentDetail | null> {
  const [p, createLog] = await Promise.all([
    prisma.payment.findUnique({
      where: { id },
      include: {
        payer: { select: { id: true, name: true, username: true, email: true, phone: true } },
        verifiedBy: { select: { name: true, username: true, email: true } },
        invoice: {
          include: {
            lease: { select: { id: true, contractNumber: true, room: { select: { code: true } } } },
          },
        },
      },
    }),
    prisma.activityLog.findFirst({
      where: { entityType: "Payment", entityId: id, action: "CREATE" },
      orderBy: { createdAt: "asc" },
      select: { actor: { select: { name: true, username: true, email: true } } },
    }),
  ]);
  if (!p) return null;

  const inv = p.invoice;
  const dueDate = dbDateToIso(inv.dueDate);
  const outstanding = Math.max(inv.total - inv.amountPaid, 0);
  return {
    id: p.id,
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    invoiceOutstanding: outstanding,
    tenantName: userName(p.payer),
    amount: p.amount,
    status: p.status,
    ...paymentRules(p),
    method: p.method,
    date: paymentDate(p),
    transferDate: p.transferDate ? wibDateIso(p.transferDate) : null,
    senderBankName: p.senderBankName,
    senderAccountName: p.senderAccountName,
    proofUrl: p.proofUrl,
    gateway:
      p.method === "PAYMENT_GATEWAY"
        ? {
            name: p.gateway,
            paymentType: p.gatewayPaymentType,
            orderId: p.gatewayOrderId,
            transactionId: p.gatewayTransactionId,
          }
        : null,
    rejectionReason: p.rejectionReason,
    reviewedBy: p.verifiedBy ? userName(p.verifiedBy) : null,
    reviewedAt: p.verifiedAt?.toISOString() ?? null,
    recordedBy: createLog?.actor ? userName(createLog.actor) : null,
    createdAt: p.createdAt.toISOString(),
    tenant: { id: p.payer.id, name: userName(p.payer), phone: p.payer.phone },
    invoice: {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      status: invoiceDisplayStatus(inv.status, dueDate, todayIso()),
      periodStart: toIso(inv.periodStart),
      periodEnd: toIso(inv.periodEnd),
      dueDate,
      total: inv.total,
      amountPaid: inv.amountPaid,
      outstanding,
      roomCode: inv.lease?.room.code ?? null,
      contract: inv.lease && { id: inv.lease.id, number: inv.lease.contractNumber },
    },
  };
}
