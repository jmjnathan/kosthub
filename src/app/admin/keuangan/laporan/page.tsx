import Link from "next/link";
import { FinanceExportButton, FinancePeriodPicker } from "@/components/admin/FinanceReportControls";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import { todayIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getFinanceYears, getMonthlyFinance, mergeFinance } from "@/server/queries/finance";

export const metadata = { title: "Laporan Laba-Rugi" };

type Props = { searchParams: Promise<{ tahun?: string; bulan?: string }> };

const pad = (n: number) => String(n).padStart(2, "0");

export default async function ProfitLossPage({ searchParams }: Props) {
  const { tahun, bulan } = await searchParams;
  const years = await getFinanceYears();
  const today = todayIso();
  const year = years.includes(Number(tahun)) ? Number(tahun) : years[0];
  const picked = Number(bulan ?? Number(today.slice(5, 7))); // bawaan: bulan ini
  const month = Number.isInteger(picked) && picked >= 1 && picked <= 12 ? picked : null; // null = setahun penuh

  const months = await getMonthlyFinance(`${year}-01`, `${year}-12`);
  const report = mergeFinance(month ? [months[month - 1]] : months);
  const yearTotal = mergeFinance(months);
  const profit = report.totalIncome - report.totalExpense;
  const period = month ? formatDate(`${year}-${pad(month)}-01`, { month: "long", year: "numeric" }) : `Tahun ${year}`;

  return (
    <>
      <PageHeader
        title="Laporan Laba-Rugi"
        subtitle={period}
        actions={<FinanceExportButton months={months} year={year} />}
      />
      <FinancePeriodPicker years={years} year={year} month={month} />

      <div className="grid mt-1">
        <div className="col-12 md:col-4">
          <StatCard label="Pendapatan" icon="pi pi-arrow-down-left" tone="success" value={formatRupiah(report.totalIncome)} />
        </div>
        <div className="col-12 md:col-4">
          <StatCard label="Pengeluaran" icon="pi pi-arrow-up-right" tone="danger" value={formatRupiah(report.totalExpense)} />
        </div>
        <div className="col-12 md:col-4">
          <StatCard
            label={profit < 0 ? "Rugi" : "Laba"}
            icon="pi pi-wallet"
            tone={profit < 0 ? "danger" : "primary"}
            value={formatRupiah(Math.abs(profit))}
          />
        </div>

        <section className="col-12 lg:col-6">
          <Breakdown title="Rincian Pendapatan" items={report.income} total={report.totalIncome} empty="Belum ada pembayaran terverifikasi.">
            {report.depositReceived > 0 && (
              <p className="text-sm text-500 mt-3 mb-0">
                Deposit masuk {formatRupiah(report.depositReceived)} tidak dihitung karena merupakan titipan penghuni.
              </p>
            )}
          </Breakdown>
        </section>
        <section className="col-12 lg:col-6">
          <Breakdown title="Rincian Pengeluaran" items={report.expense} total={report.totalExpense} empty="Belum ada pengeluaran." />
        </section>

        <section className="col-12">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">Rekap Bulanan {year}</h2>
            <div className="overflow-x-auto">
              <table className="invoice-lines">
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th className="num finance-wide">Pendapatan</th>
                    <th className="num finance-wide">Pengeluaran</th>
                    <th className="num">Laba / Rugi</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m, i) => (
                    <tr key={m.month}>
                      <td className={i + 1 === month ? "font-bold" : undefined}>
                        <Link href={`?tahun=${year}&bulan=${i + 1}`} scroll={false} className="no-underline text-color hover:text-primary">
                          {formatDate(`${m.month}-01`, { month: "long" })}
                        </Link>
                        <InOut income={m.totalIncome} expense={m.totalExpense} />
                      </td>
                      <td className="num finance-wide">{formatRupiah(m.totalIncome)}</td>
                      <td className="num finance-wide">{formatRupiah(m.totalExpense)}</td>
                      <Profit value={m.totalIncome - m.totalExpense} />
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td>
                      Total
                      <InOut income={yearTotal.totalIncome} expense={yearTotal.totalExpense} />
                    </td>
                    <td className="num finance-wide">{formatRupiah(yearTotal.totalIncome)}</td>
                    <td className="num finance-wide">{formatRupiah(yearTotal.totalExpense)}</td>
                    <Profit value={yearTotal.totalIncome - yearTotal.totalExpense} />
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-500 mt-3 mb-0">
              Dihitung dari uang yang benar-benar masuk dan keluar: pembayaran terverifikasi menurut tanggal bayar, dan
              pengeluaran menurut tanggalnya. Tagihan yang belum dibayar tidak termasuk.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

/** HP: kolom Pendapatan & Pengeluaran disembunyikan, angkanya pindah ke bawah nama bulan */
function InOut({ income, expense }: { income: number; expense: number }) {
  if (income === 0 && expense === 0) return null;
  return (
    <span className="block md:hidden text-sm text-500 font-normal mt-1">
      Masuk {formatRupiah(income)}
      <br />
      Keluar {formatRupiah(expense)}
    </span>
  );
}

function Profit({ value }: { value: number }) {
  return <td className={`num font-medium ${value < 0 ? "text-red-500" : value > 0 ? "text-green-600" : ""}`}>{formatRupiah(value)}</td>;
}

function Breakdown({
  title,
  items,
  total,
  empty,
  children,
}: {
  title: string;
  items: Record<string, number>;
  total: number;
  empty: string;
  children?: React.ReactNode;
}) {
  const rows = Object.entries(items).sort((a, b) => b[1] - a[1]);
  return (
    <div className="app-card detail-card h-full">
      <h2 className="detail-card__title">{title}</h2>
      {rows.length === 0 ? (
        <p className="m-0 text-500">{empty}</p>
      ) : (
        <ul className="tenant-lines">
          {rows.map(([name, value]) => (
            <li key={name}>
              <span className="flex-1">{name}</span>
              <span className="text-500">{total > 0 ? Math.round((value / total) * 100) : 0}%</span>
              <span className="font-medium white-space-nowrap">{formatRupiah(value)}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}
