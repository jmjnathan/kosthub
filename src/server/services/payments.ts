import type { InvoiceStatus, PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";
import { dbDateToIso, isoToDbDate, todayIso } from "@/lib/utils/date";
import { extendLeaseForPaidPeriod } from "@/server/services/leases";

export type PaymentRules = {
  editable: boolean;
  deletable: boolean;
  verifiable: boolean;
  rejectable: boolean;
};

/**
 * Aksi yang boleh dilakukan pada pembayaran (dicek ulang di setiap Server Action):
 *  - Verifikasi / Tolak : hanya yang Menunggu Verifikasi
 *  - Ubah               : transfer / tunai yang menunggu verifikasi atau sudah terverifikasi (koreksi salah catat)
 *  - Hapus              : transfer / tunai yang sudah terverifikasi atau ditolak; menunggu verifikasi → Tolak
 * Pembayaran online (payment gateway) hanya diubah oleh gateway, jadi tidak bisa diubah / dihapus.
 */
export function paymentRules(p: { status: PaymentStatus; method: PaymentMethod }): PaymentRules {
  const manual = p.method !== "PAYMENT_GATEWAY";
  const awaiting = p.status === "AWAITING_VERIFICATION";
  return {
    editable: manual && (awaiting || p.status === "VERIFIED"),
    deletable: manual && (p.status === "VERIFIED" || p.status === "REJECTED"),
    verifiable: awaiting,
    rejectable: awaiting,
  };
}

/** Tagihan yang masih bisa menerima pembayaran */
export const PAYABLE_INVOICE_STATUSES = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] as const satisfies InvoiceStatus[];
export const isPayableInvoice = (status: InvoiceStatus) => (PAYABLE_INVOICE_STATUSES as readonly string[]).includes(status);

/**
 * Waktu bayar dari tanggal pilihan admin: hari ini → saat ini; tanggal lain → 00:00 UTC (07:00 WIB)
 * agar tetap jatuh di tanggal yang sama saat ditampilkan dalam WIB.
 */
export function paidAtFromIso(iso: string): Date {
  return iso === todayIso() ? new Date() : isoToDbDate(iso);
}

/**
 * Kunci baris tagihan selama transaksi berjalan, agar dua admin yang mencatat / memverifikasi
 * bersamaan tidak membuat tagihan terbayar melebihi totalnya.
 */
export async function lockInvoice(tx: Prisma.TransactionClient, invoiceId: string) {
  await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId} FOR UPDATE`;
  return tx.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      total: true,
      amountPaid: true,
      tenantId: true,
      tenant: { select: { name: true, username: true, email: true } },
    },
  });
}

export type LockedInvoice = NonNullable<Awaited<ReturnType<typeof lockInvoice>>>;

/**
 * Hitung ulang tagihan dari pembayaran terverifikasinya:
 * amountPaid = jumlah pembayaran Terverifikasi; status Lunas / Dibayar Sebagian / Belum Bayar (atau Terlambat).
 * Dipanggil setiap kali pembayaran dicatat, diubah, diverifikasi, ditolak, atau dihapus.
 * Tagihan sewa yang baru lunas memperpanjang kontrak bulanan s.d. akhir periodenya (extendLeaseForPaidPeriod).
 */
export async function syncInvoicePayments(tx: Prisma.TransactionClient, invoiceId: string) {
  const [invoice, verified] = await Promise.all([
    tx.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
      select: {
        status: true,
        total: true,
        dueDate: true,
        leaseId: true,
        periodEnd: true,
        _count: { select: { items: { where: { type: "RENT" } } } },
      },
    }),
    tx.payment.aggregate({
      where: { invoiceId, status: "VERIFIED" },
      _sum: { amount: true },
      _max: { paidAt: true },
    }),
  ]);

  const amountPaid = verified._sum.amount ?? 0;
  let status = invoice.status;
  // Draf & dibatalkan tidak menerima pembayaran, statusnya tidak disentuh
  if (status !== "DRAFT" && status !== "VOID") {
    if (amountPaid >= invoice.total) status = "PAID";
    else if (amountPaid > 0) status = "PARTIALLY_PAID";
    else status = dbDateToIso(invoice.dueDate) < todayIso() ? "OVERDUE" : "UNPAID";
  }

  await tx.invoice.update({
    where: { id: invoiceId },
    data: { amountPaid, status, paidAt: status === "PAID" ? (verified._max.paidAt ?? new Date()) : null },
  });

  const { leaseId, periodEnd } = invoice;
  const justPaidRent = status === "PAID" && invoice.status !== "PAID" && invoice._count.items > 0;
  if (justPaidRent && leaseId && periodEnd) await extendLeaseForPaidPeriod(tx, leaseId, periodEnd);

  return { amountPaid, status };
}
