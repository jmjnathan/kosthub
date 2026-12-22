"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { activeStatusColumn, activeStatusFilter } from "@/components/crud/presets";
import { deleteHouseRuleAction } from "@/server/actions/house-rules";
import type { HouseRuleRow } from "@/server/queries/house-rules";

const columns: ResourceColumn<HouseRuleRow>[] = [
  { field: "number", header: "No.", sortable: true, searchable: false, style: { width: "5rem" } },
  { field: "title", header: "Judul", sortable: true, body: (r) => <span className="font-medium">{r.title}</span> },
  { field: "content", header: "Isi Aturan", body: (r) => <span className="cell-clamp">{r.content}</span> },
  activeStatusColumn<HouseRuleRow>(),
];

const filters: ResourceFilter<HouseRuleRow>[] = [activeStatusFilter<HouseRuleRow>()];

export function HouseRuleTable({ rows }: { rows: HouseRuleRow[] }) {
  return (
    <ResourceTable
      title="Aturan Kos"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari judul atau isi aturan…"
      itemLabel={(r) => `aturan "${r.title}"`}
      createHref="/admin/master/aturan-kos/baru"
      createLabel="Tambah Aturan"
      editHref={(r) => `/admin/master/aturan-kos/${r.id}/edit`}
      deleteAction={deleteHouseRuleAction}
      exportFileName="aturan-kos"
      info={{
        title: "Tentang aturan kos",
        items: [
          "Aturan aktif tampil untuk penghuni dan calon penghuni sesuai urutan nomor.",
          "Ubah kolom Urutan Tampil di form untuk menggeser posisi aturan.",
        ],
      }}
      emptyTitle="Belum ada aturan kos"
    />
  );
}
