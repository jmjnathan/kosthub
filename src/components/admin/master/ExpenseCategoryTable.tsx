"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { activeStatusColumn, activeStatusFilter, countLabel } from "@/components/crud/presets";
import { deleteExpenseCategoryAction } from "@/server/actions/expense-categories";
import type { ExpenseCategoryRow } from "@/server/queries/expense-categories";

const columns: ResourceColumn<ExpenseCategoryRow>[] = [
  { field: "name", header: "Nama Kategori", sortable: true, body: (r) => <span className="font-medium">{r.name}</span> },
  {
    field: "description",
    header: "Keterangan",
    body: (r) => (r.description ? <span className="cell-clamp">{r.description}</span> : "—"),
  },
  {
    field: "expenseCount",
    header: "Jumlah Transaksi",
    sortable: true,
    searchable: false,
    body: (r) => countLabel(r.expenseCount, "transaksi"),
  },
  activeStatusColumn<ExpenseCategoryRow>(),
];

const filters: ResourceFilter<ExpenseCategoryRow>[] = [activeStatusFilter<ExpenseCategoryRow>()];

export function ExpenseCategoryTable({ rows }: { rows: ExpenseCategoryRow[] }) {
  return (
    <ResourceTable
      title="Kategori Pengeluaran"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari nama atau keterangan…"
      itemLabel={(r) => `kategori ${r.name}`}
      createHref="/admin/master/kategori-pengeluaran/baru"
      createLabel="Tambah Kategori"
      editHref={(r) => `/admin/master/kategori-pengeluaran/${r.id}/edit`}
      deleteAction={deleteExpenseCategoryAction}
      deleteMessage={(r) => `Hapus kategori pengeluaran ${r.name}?`}
      exportFileName="kategori-pengeluaran"
      info={{
        title: "Tentang kategori pengeluaran",
        items: [
          "Dipakai untuk mengelompokkan pengeluaran di Keuangan dan Laporan Laba-Rugi.",
          "Kategori yang sudah dipakai transaksi tidak bisa dihapus. Nonaktifkan saja.",
        ],
      }}
      emptyTitle="Belum ada kategori pengeluaran"
    />
  );
}
