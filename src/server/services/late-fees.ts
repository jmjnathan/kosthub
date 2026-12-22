import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { lateFeeOn, type LateFeeTerms } from "@/lib/utils/billing";
import { dbDateToIso, isoToDbDate, todayIso } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";
import { logActivity } from "@/server/services/activity-log";
import { notifyUser } from "@/server/services/notifications";
import { lockInvoice, PAYABLE_INVOICE_STATUSES } from "@/server/services/payments";

/**
 * `lateFeeAppliedAt` menandai denda dikelola otomatis:
 *  - kosong + ada baris denda : denda diisi admin            → cron tidak menyentuhnya
 *  - terisi + ada baris denda : denda otomatis               → cron memperbarui nilainya
 *  - terisi + tanpa baris     : denda otomatis dihapus admin → cron tidak mengenakannya lagi
 * Fungsi ini menentukan nilainya setelah admin mengubah tagihan.
 */
export function lateFeeMarkAfterEdit(current: { lateFee: number; lateFeeAppliedAt: Date | null }, newLateFee: number) {
  const adjusted = newLateFee > 0 && newLateFee !== current.lateFee;
  return adjusted ? null : current.lateFeeAppliedAt;
}

/** Tagihan yang mungkin kena denda. Pembayaran yang sedang diperiksa menahan denda, agar penghuni tidak rugi menunggu admin. */
const chargeable = (today: string) =>
  ({
    status: { in: [...PAYABLE_INVOICE_STATUSES] },
    dueDate: { lt: isoToDbDate(today) },
    lease: { is: { status: "ACTIVE", lateFeeAmount: { gt: 0 } } },
    payments: { none: { status: { in: ["PENDING", "AWAITING_VERIFICATION"] } } },
  }) satisfies Prisma.InvoiceWhereInput;

function lateFeeDescription(terms: LateFeeTerms, days: number): string {
  switch (terms.lateFeeType) {
    case "PER_DAY":
      return `Denda keterlambatan ${days} hari × ${formatRupiah(terms.lateFeeAmount)}`;
    case "PERCENTAGE":
      return `Denda keterlambatan ${terms.lateFeeAmount}%`;
    case "FIXED":
      return "Denda keterlambatan";
  }
}

/** Hitung & simpan denda satu tagihan. null = tidak ada yang berubah. */
async function applyLateFee(tx: Prisma.TransactionClient, invoiceId: string, today: string) {
  await lockInvoice(tx, invoiceId); // cegah bentrok dengan pembayaran yang sedang dicatat
  const inv = await tx.invoice.findFirst({
    where: { id: invoiceId, ...chargeable(today) },
    select: {
      invoiceNumber: true,
      tenantId: true,
      dueDate: true,
      subtotal: true,
      discount: true,
      lateFee: true,
      lateFeeAppliedAt: true,
      items: { where: { type: "LATE_FEE" }, select: { id: true } },
      lease: { select: { gracePeriodDays: true, lateFeeType: true, lateFeeAmount: true, lateFeeMax: true } },
    },
  });
  if (!inv?.lease) return null;

  const [item] = inv.items;
  const managedByAdmin = inv.lateFeeAppliedAt ? !item : !!item; // lihat lateFeeMarkAfterEdit
  if (managedByAdmin) return null;

  const base = inv.subtotal - inv.discount;
  const { days, fee } = lateFeeOn(inv.lease, base, dbDateToIso(inv.dueDate), today);
  if (fee <= inv.lateFee) return null; // denda yang sudah dikenakan tidak pernah turun sendiri

  const row = { description: lateFeeDescription(inv.lease, days), quantity: 1, unitPrice: fee, amount: fee };
  await tx.invoice.update({
    where: { id: invoiceId },
    data: {
      lateFee: fee,
      total: base + fee,
      lateFeeAppliedAt: new Date(),
      items: item ? { update: { where: { id: item.id }, data: row } } : { create: { type: "LATE_FEE", ...row } },
    },
  });

  if (!item) {
    await notifyUser(
      inv.tenantId,
      {
        type: "LATE_FEE_APPLIED",
        title: "Tagihan terkena denda",
        body: `${inv.invoiceNumber} melewati jatuh tempo dan dikenai denda ${formatRupiah(fee)}.`,
        link: `/portal/tagihan/${invoiceId}`,
      },
      tx,
    );
  }
  return { invoiceNumber: inv.invoiceNumber, lateFee: fee, added: fee - inv.lateFee };
}

/**
 * Cron harian: tandai tagihan lewat jatuh tempo sebagai Terlambat, lalu kenakan / perbarui dendanya.
 * Tiap tagihan punya transaksi sendiri: satu yang gagal tidak menghentikan yang lain, dan karena denda
 * selalu dihitung ulang dari jatuh tempo, sisanya menyusul saat dijalankan lagi.
 */
export async function applyLateFees(today = todayIso()) {
  const overdue = await prisma.invoice.updateMany({
    where: { status: "UNPAID", dueDate: { lt: isoToDbDate(today) } },
    data: { status: "OVERDUE" },
  });

  const candidates = await prisma.invoice.findMany({
    where: chargeable(today),
    orderBy: { invoiceNumber: "asc" },
    select: { id: true, invoiceNumber: true },
  });

  const charged: { invoiceNumber: string; lateFee: number; added: number }[] = [];
  const failed: string[] = [];
  for (const { id, invoiceNumber } of candidates) {
    try {
      const result = await prisma.$transaction((tx) => applyLateFee(tx, id, today));
      if (result) charged.push(result);
    } catch (e) {
      console.error(`[cron] denda ${invoiceNumber} gagal:`, e);
      failed.push(invoiceNumber);
    }
  }

  if (charged.length > 0) {
    await logActivity({
      action: "APPLY_LATE_FEE",
      entityType: "Invoice",
      description: `Sistem mengenakan / memperbarui denda ${charged.length} tagihan`,
      metadata: { date: today, invoices: charged },
    });
  }
  return { markedOverdue: overdue.count, charged, failed };
}
