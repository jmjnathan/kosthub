"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { downloadCsv } from "@/lib/utils/export";
import { formatDate } from "@/lib/utils/format";
import type { MonthFinance } from "@/server/queries/finance";

const monthName = (month: string) => formatDate(`${month}-01`, { month: "long" });

/** Pilihan periode laporan; disimpan di URL agar bisa dibagikan / di-refresh */
export function FinancePeriodPicker({ years, year, month }: { years: number[]; year: number; month: number | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const go = (y: number, m: number | null) =>
    startTransition(() => router.replace(`${pathname}?tahun=${y}&bulan=${m ?? "semua"}`, { scroll: false }));

  const months = [
    { value: 0, label: "Setahun Penuh" },
    ...Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: monthName(`2026-${String(i + 1).padStart(2, "0")}`) })),
  ];

  return (
    <div className="grid" aria-busy={pending}>
      <div className="col-6 md:col-3">
        <Dropdown
          value={month ?? 0}
          options={months}
          onChange={(e) => go(year, e.value || null)}
          aria-label="Bulan"
          className="w-full"
          scrollHeight="320px"
        />
      </div>
      <div className="col-6 md:col-3">
        <Dropdown
          value={year}
          options={years.map((y) => ({ value: y, label: String(y) }))}
          onChange={(e) => go(e.value, month)}
          aria-label="Tahun"
          className="w-full"
        />
      </div>
    </div>
  );
}

/** Export rekap bulanan satu tahun, kolomnya mengikuti jenis pendapatan & kategori yang ada */
export function FinanceExportButton({ months, year }: { months: MonthFinance[]; year: number }) {
  function exportCsv() {
    const keys = (pick: (m: MonthFinance) => Record<string, number>) => [...new Set(months.flatMap((m) => Object.keys(pick(m))))];
    downloadCsv(
      months,
      [
        { header: "Bulan", value: (m) => `${monthName(m.month)} ${year}` },
        ...keys((m) => m.income).map((k) => ({ header: `Pendapatan: ${k}`, value: (m: MonthFinance) => m.income[k] ?? 0 })),
        { header: "Total Pendapatan", value: (m) => m.totalIncome },
        ...keys((m) => m.expense).map((k) => ({ header: `Pengeluaran: ${k}`, value: (m: MonthFinance) => m.expense[k] ?? 0 })),
        { header: "Total Pengeluaran", value: (m) => m.totalExpense },
        { header: "Laba / Rugi", value: (m) => m.totalIncome - m.totalExpense },
      ],
      `laba-rugi-${year}`,
    );
  }
  return <Button type="button" label="Export Excel" icon="pi pi-download" severity="secondary" outlined onClick={exportCsv} />;
}
