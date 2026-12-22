import type { InvoiceItemType } from "@prisma/client";
import { INVOICE_ITEM_TYPE } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import { addMonthsIso, dbDateToIso, isoToDbDate, monthsBetween, todayIso, wibDateIso, wibMonthRange } from "@/lib/utils/date";
import { allocatePayment } from "@/lib/utils/finance";

/**
 * Laporan laba-rugi berbasis kas: pendapatan = pembayaran Terverifikasi menurut tanggal bayar (WIB),
 * pengeluaran = menu Pengeluaran menurut tanggalnya.
 * Deposit adalah titipan penghuni, jadi BUKAN pendapatan. Yang diakui hanya potongannya saat kontrak berakhir.
 */
export type MonthFinance = {
  /** "YYYY-MM" */
  month: string;
  /** Nama jenis pendapatan → nominal */
  income: Record<string, number>;
  /** Nama kategori pengeluaran → nominal */
  expense: Record<string, number>;
  totalIncome: number;
  totalExpense: number;
  /** Deposit yang masuk lewat tagihan; hanya informasi, tidak dihitung */
  depositReceived: number;
};

const DEPOSIT_DEDUCTION = "Potongan Deposit";

const add = (target: Record<string, number>, key: string, value: number) => {
  target[key] = (target[key] ?? 0) + value;
};
const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** Pendapatan & pengeluaran per bulan, `from` s.d. `to` ("YYYY-MM", inklusif). Bulan tanpa transaksi tetap ada. */
export async function getMonthlyFinance(from: string, to: string): Promise<MonthFinance[]> {
  const range = wibMonthRange(from, to);
  const [payments, deposits, expenses] = await Promise.all([
    prisma.payment.findMany({
      where: { status: "VERIFIED", paidAt: range },
      select: { amount: true, paidAt: true, invoice: { select: { items: { select: { type: true, amount: true } } } } },
    }),
    prisma.deposit.findMany({
      where: { settledAt: range, deductionAmount: { gt: 0 } },
      select: { deductionAmount: true, settledAt: true },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: isoToDbDate(`${from}-01`), lt: isoToDbDate(addMonthsIso(`${to}-01`, 1)) } },
      select: { amount: true, expenseDate: true, category: { select: { name: true } } },
    }),
  ]);

  const months = new Map<string, MonthFinance>();
  for (let i = 0; i <= monthsBetween(from, to); i++) {
    const month = addMonthsIso(`${from}-01`, i).slice(0, 7);
    months.set(month, { month, income: {}, expense: {}, totalIncome: 0, totalExpense: 0, depositReceived: 0 });
  }
  const at = (iso: string) => months.get(iso.slice(0, 7))!;

  for (const p of payments) {
    const m = at(wibDateIso(p.paidAt!));
    for (const [type, value] of Object.entries(allocatePayment(p.amount, p.invoice.items)) as [InvoiceItemType, number][]) {
      if (type === "DEPOSIT") m.depositReceived += value;
      else add(m.income, INVOICE_ITEM_TYPE[type], value);
    }
  }
  for (const d of deposits) add(at(wibDateIso(d.settledAt!)).income, DEPOSIT_DEDUCTION, d.deductionAmount);
  for (const e of expenses) add(at(dbDateToIso(e.expenseDate)).expense, e.category.name, e.amount);

  return [...months.values()].map((m) => ({ ...m, totalIncome: sum(m.income), totalExpense: sum(m.expense) }));
}

/** Gabungkan beberapa bulan menjadi satu ringkasan */
export function mergeFinance(months: MonthFinance[]) {
  const income: Record<string, number> = {};
  const expense: Record<string, number> = {};
  let depositReceived = 0;
  for (const m of months) {
    for (const [k, v] of Object.entries(m.income)) add(income, k, v);
    for (const [k, v] of Object.entries(m.expense)) add(expense, k, v);
    depositReceived += m.depositReceived;
  }
  return { income, expense, depositReceived, totalIncome: sum(income), totalExpense: sum(expense) };
}

/** Tahun yang punya transaksi s.d. tahun ini, terbaru dulu */
export async function getFinanceYears(): Promise<number[]> {
  const [payment, expense] = await Promise.all([
    prisma.payment.aggregate({ where: { status: "VERIFIED" }, _min: { paidAt: true } }),
    prisma.expense.aggregate({ _min: { expenseDate: true } }),
  ]);
  const current = Number(todayIso().slice(0, 4));
  const first = Math.min(
    current,
    payment._min.paidAt ? Number(wibDateIso(payment._min.paidAt).slice(0, 4)) : current,
    expense._min.expenseDate ? expense._min.expenseDate.getUTCFullYear() : current,
  );
  return Array.from({ length: current - first + 1 }, (_, i) => current - i);
}
