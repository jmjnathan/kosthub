import type { InvoiceStatus, PaymentStatus, Prisma } from "@prisma/client";
import { billingPeriod, currentPeriodIndex, lastPeriodDueBy, periodIndexForMonth } from "@/lib/utils/billing";
import { dbDateToIso, isoToDbDate } from "@/lib/utils/date";
import { invoiceTotals, itemAmount, rentItemDescription, type InvoiceItemData } from "@/lib/validations/invoice";

/** Pembayaran yang masih berlaku: sedang diproses atau sudah diterima */
export const LIVE_PAYMENT_STATUSES = ["PENDING", "AWAITING_VERIFICATION", "VERIFIED"] as const satisfies PaymentStatus[];

export type InvoiceRules = {
  editable: boolean;
  publishable: boolean;
  voidable: boolean;
  deletable: boolean;
};

/**
 * Aksi yang boleh dilakukan pada tagihan (dicek ulang di setiap Server Action):
 *  - Ubah      : draf / sudah terbit, selama belum ada pembayaran yang masuk atau diproses
 *  - Terbitkan : hanya draf
 *  - Batalkan  : sudah terbit & belum ada pembayaran → Dibatalkan (tetap tersimpan sebagai riwayat)
 *  - Hapus     : draf atau tagihan yang sudah dibatalkan, tanpa riwayat pembayaran sama sekali
 */
export function invoiceRules(inv: {
  status: InvoiceStatus;
  amountPaid: number;
  payments: { status: PaymentStatus }[];
}): InvoiceRules {
  const live = inv.payments.some((p) => (LIVE_PAYMENT_STATUSES as readonly string[]).includes(p.status));
  const untouched = inv.amountPaid === 0 && !live;
  const issued = inv.status === "UNPAID" || inv.status === "OVERDUE";
  return {
    editable: (inv.status === "DRAFT" || issued) && untouched,
    publishable: inv.status === "DRAFT",
    voidable: issued && untouched,
    deletable: (inv.status === "DRAFT" || inv.status === "VOID") && inv.amountPaid === 0 && inv.payments.length === 0,
  };
}

const INVOICE_PREFIX = "INV";

/**
 * Nomor tagihan berikutnya, urut per bulan terbit: INV/2026/12/0001, INV/2026/12/0002, …
 * Dipanggil di dalam transaksi; jika 2 admin menyimpan bersamaan, salah satunya kena unique
 * violation dan Server Action mencoba lagi.
 */
export async function nextInvoiceNumbers(tx: Prisma.TransactionClient, issueIso: string, count = 1): Promise<string[]> {
  const prefix = `${INVOICE_PREFIX}/${issueIso.slice(0, 4)}/${issueIso.slice(5, 7)}/`;
  const last = await tx.invoice.findFirst({
    where: { invoiceNumber: { startsWith: prefix } },
    // Urut teks aman selama nomor ≤ 4 digit per bulan
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });
  const n = last ? Number.parseInt(last.invoiceNumber.slice(prefix.length), 10) || 0 : 0;
  return Array.from({ length: count }, (_, i) => `${prefix}${String(n + i + 1).padStart(4, "0")}`);
}

/** Baris InvoiceItem siap simpan; diskon disimpan sebagai amount negatif */
export function invoiceItemRows(items: InvoiceItemData[]) {
  return items.map((i) => ({
    type: i.type,
    description: i.description,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    amount: itemAmount(i),
  }));
}

export type GenerateSummary = {
  created: { id: string; invoiceNumber: string; tenantId: string; total: number; dueDate: Date }[];
  /** Kontrak yang semua periodenya s.d. bulan itu sudah ditagih */
  alreadyBilled: number;
  /** Kontrak yang belum mulai / sudah lewat masa kontraknya di bulan itu */
  outsideTerm: number;
};

/**
 * Indeks periode yang perlu ditagih agar kontrak tertagih s.d. periode yang jatuh tempo di `month`:
 *  - periode yang dimulai (= jatuh tempo) di bulan itu, ditambah
 *  - periode terlewat setelah tagihan sewa terakhir kontrak. Kontrak yang belum pernah ditagih mulai dari
 *    periode yang sedang berjalan, jadi bulan-bulan sebelum aplikasi dipakai tidak ikut ditagih.
 * Periode yang sudah ada tagihannya (termasuk yang dibatalkan) tidak diulang.
 */
function periodsToBill(lastIndex: number, billed: Set<number>, currentIndex: number): number[] {
  const first = billed.size > 0 ? Math.max(...billed) + 1 : currentIndex;
  const indexes = new Set([lastIndex]);
  for (let i = Math.max(first, 0); i < lastIndex; i++) indexes.add(i);
  return [...indexes].filter((i) => !billed.has(i)).sort((a, b) => a - b);
}

/** Batas periode yang ditagih: satu bulan jatuh tempo penuh, atau semua yang jatuh tempo s.d. suatu tanggal */
type GenerateScope = { month: string; dueBy?: never } | { dueBy: string; month?: never };

/**
 * Terbitkan tagihan sewa semua kontrak Aktif s.d. periode yang jatuh tempo pada `month` ("YYYY-MM")
 * atau paling lambat tanggal `dueBy` ("YYYY-MM-DD"), termasuk periode terlewat (lihat periodsToBill). Aman dijalankan ulang: periode yang sudah ditagih dilewati
 * (juga dijaga unique [leaseId, periodStart]).
 * Kontrak durasi tetap tidak ditagih melewati tanggal akhirnya; kontrak bulanan tetap ditagih karena
 * tanggal akhirnya baru maju setelah sewa dibayar (lihat extendLeaseForPaidPeriod).
 * Jatuh tempo yang sudah lewat saat diterbitkan diganti tanggal terbit, agar penghuni tidak langsung terlambat.
 * Dipakai tombol Tagihan Bulanan (`month`) dan cron generate-invoices (`dueBy`).
 */
export async function generateRentInvoices(
  tx: Prisma.TransactionClient,
  { month, dueBy, issueDate, status }: GenerateScope & { issueDate: string; status: "UNPAID" | "DRAFT" },
): Promise<GenerateSummary> {
  const leases = await tx.lease.findMany({
    where: { status: "ACTIVE" },
    orderBy: { contractNumber: "asc" },
    select: {
      id: true,
      tenantId: true,
      startDate: true,
      endDate: true,
      autoRenew: true,
      monthlyRent: true,
      billingDay: true,
      room: { select: { code: true } },
      invoices: { where: { periodStart: { not: null } }, select: { periodStart: true } },
    },
  });

  let outsideTerm = 0;
  let alreadyBilled = 0;
  const todo = leases.flatMap((lease) => {
    const terms = { startDate: dbDateToIso(lease.startDate), billingDay: lease.billingDay };
    const lastIndex = dueBy ? lastPeriodDueBy(terms, dueBy) : periodIndexForMonth(terms.startDate, month!);
    if (lastIndex < 0) {
      outsideTerm += 1;
      return [];
    }

    const billed = new Set(
      lease.invoices.flatMap((i) => (i.periodStart ? [periodIndexForMonth(terms.startDate, dbDateToIso(i.periodStart))] : [])),
    );
    const endIso = dbDateToIso(lease.endDate);
    const currentIndex = currentPeriodIndex(terms, issueDate);
    // Otomatis: periode lama yang belum pernah ditagih tidak dipilih siapa pun, jadi jangan ditagih mundur
    const minIndex = dueBy ? Math.min(currentIndex, billed.size > 0 ? Math.max(...billed) + 1 : currentIndex) : 0;
    const periods = periodsToBill(lastIndex, billed, currentIndex)
      .filter((index) => index >= minIndex)
      .map((index) => billingPeriod(terms, index))
      .filter((p) => lease.autoRenew || p.start <= endIso);

    if (periods.length === 0) {
      if (billed.has(lastIndex)) alreadyBilled += 1;
      else outsideTerm += 1;
    }
    return periods.map((period) => ({ lease, period }));
  });
  const numbers = await nextInvoiceNumbers(tx, issueDate, todo.length);

  const created: GenerateSummary["created"] = [];
  for (const [i, { lease, period }] of todo.entries()) {
    const item: InvoiceItemData = {
      type: "RENT",
      description: rentItemDescription(lease.room.code, period),
      quantity: 1,
      unitPrice: lease.monthlyRent,
    };
    const invoice = await tx.invoice.create({
      data: {
        invoiceNumber: numbers[i],
        leaseId: lease.id,
        tenantId: lease.tenantId,
        periodStart: isoToDbDate(period.start),
        periodEnd: isoToDbDate(period.end),
        issueDate: isoToDbDate(issueDate),
        dueDate: isoToDbDate(period.due < issueDate ? issueDate : period.due),
        status,
        isAutoGenerated: true,
        ...invoiceTotals([item]),
        items: { create: invoiceItemRows([item]) },
      },
      select: { id: true, invoiceNumber: true, tenantId: true, total: true, dueDate: true },
    });
    created.push(invoice);
  }

  return { created, alreadyBilled, outsideTerm };
}
