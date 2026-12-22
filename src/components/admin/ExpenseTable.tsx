"use client";

import { useMemo } from "react";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { deleteExpenseAction } from "@/server/actions/expenses";
import type { ExpenseRow } from "@/server/queries/expenses";

const monthLabel = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

const columns: ResourceColumn<ExpenseRow>[] = [
  {
    field: "date",
    header: "Tanggal",
    sortable: true,
    searchable: false,
    body: (r) => <span className="white-space-nowrap">{formatDate(r.date)}</span>,
    exportValue: (r) => formatDate(r.date),
  },
  { field: "category", header: "Kategori", sortable: true },
  {
    field: "description",
    header: "Keterangan",
    body: (r) => (
      <>
        <span className="block">
          {r.description}
          {r.receiptUrl && <i className="pi pi-image text-500 ml-2" title="Ada foto struk" aria-label="Ada foto struk" />}
        </span>
        {r.vendor && <span className="block text-sm text-500">{r.vendor}</span>}
      </>
    ),
  },
  { field: "vendor", header: "Dibayar Kepada", hidden: true },
  { field: "createdBy", header: "Dicatat Oleh", sortable: true, body: (r) => r.createdBy ?? <span className="text-400">—</span> },
  {
    field: "amount",
    header: "Jumlah",
    sortable: true,
    searchable: false,
    body: (r) => <span className="font-medium white-space-nowrap">{formatRupiah(r.amount)}</span>,
  },
];

export function ExpenseTable({ rows }: { rows: ExpenseRow[] }) {
  const filters = useMemo<ResourceFilter<ExpenseRow>[]>(() => {
    const months = Array.from(new Set(rows.map((r) => r.month))).sort().reverse();
    return [
      { field: "category", placeholder: "Semua Kategori" },
      { field: "month", placeholder: "Semua Bulan", options: months.map((m) => ({ value: m, label: monthLabel(m) })) },
    ];
  }, [rows]);

  return (
    <ResourceTable
      title="Pengeluaran"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari keterangan, kategori, penerima…"
      itemLabel={(r) => `pengeluaran ${formatRupiah(r.amount)} (${r.description})`}
      createHref="/admin/keuangan/pengeluaran/baru"
      createLabel="Catat Pengeluaran"
      editHref={(r) => `/admin/keuangan/pengeluaran/${r.id}/edit`}
      deleteAction={deleteExpenseAction}
      rowActions={(r) =>
        r.receiptUrl
          ? [{ label: "Lihat Struk", icon: "pi pi-image", command: () => void window.open(r.receiptUrl!, "_blank", "noopener") }]
          : []
      }
      exportFileName="pengeluaran"
      info={{
        title: "Cara kerja pengeluaran",
        items: [
          "Catat semua biaya operasional kos: listrik, air, gaji, perbaikan, dan lainnya.",
          "Pengeluaran langsung masuk ke Laporan Laba-Rugi sesuai tanggal dan kategorinya.",
        ],
      }}
      emptyTitle="Belum ada pengeluaran"
    />
  );
}
