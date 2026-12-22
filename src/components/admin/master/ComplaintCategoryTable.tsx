"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { IconName, activeStatusColumn, activeStatusFilter, countLabel } from "@/components/crud/presets";
import { deleteComplaintCategoryAction } from "@/server/actions/complaint-categories";
import type { ComplaintCategoryRow } from "@/server/queries/complaint-categories";

const columns: ResourceColumn<ComplaintCategoryRow>[] = [
  { field: "name", header: "Nama Kategori", sortable: true, body: (r) => <IconName icon={r.icon} name={r.name} /> },
  {
    field: "complaintCount",
    header: "Jumlah Tiket",
    sortable: true,
    searchable: false,
    body: (r) => countLabel(r.complaintCount, "tiket"),
  },
  activeStatusColumn<ComplaintCategoryRow>(),
];

const filters: ResourceFilter<ComplaintCategoryRow>[] = [activeStatusFilter<ComplaintCategoryRow>()];

export function ComplaintCategoryTable({ rows }: { rows: ComplaintCategoryRow[] }) {
  return (
    <ResourceTable
      title="Kategori Komplain"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari nama kategori…"
      itemLabel={(r) => `kategori ${r.name}`}
      createHref="/admin/master/kategori-komplain/baru"
      createLabel="Tambah Kategori"
      editHref={(r) => `/admin/master/kategori-komplain/${r.id}/edit`}
      deleteAction={deleteComplaintCategoryAction}
      deleteMessage={(r) => `Hapus kategori komplain ${r.name}?`}
      exportFileName="kategori-komplain"
      info={{
        title: "Tentang kategori komplain",
        items: [
          "Kategori aktif menjadi pilihan saat penghuni mengirim tiket komplain.",
          "Kategori yang sudah dipakai tiket tidak bisa dihapus. Nonaktifkan saja.",
        ],
      }}
      emptyTitle="Belum ada kategori komplain"
    />
  );
}
