"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { IconName, activeStatusColumn, activeStatusFilter } from "@/components/crud/presets";
import { FACILITY_KIND } from "@/constants/status";
import { deleteFacilityAction } from "@/server/actions/facilities";
import type { FacilityRow } from "@/server/queries/facilities";

/** "3 tipe kamar · 2 kamar" */
function usage(r: FacilityRow) {
  const parts = [r.typeCount > 0 && `${r.typeCount} tipe kamar`, r.roomCount > 0 && `${r.roomCount} kamar`];
  return parts.filter(Boolean).join(" · ") || "—";
}

const columns: ResourceColumn<FacilityRow>[] = [
  { field: "name", header: "Nama Fasilitas", sortable: true, body: (r) => <IconName icon={r.icon} name={r.name} /> },
  {
    field: "kind",
    header: "Jenis",
    sortable: true,
    searchable: false,
    body: (r) => FACILITY_KIND[r.kind],
    exportValue: (r) => FACILITY_KIND[r.kind],
  },
  { field: "typeCount", header: "Dipakai di", searchable: false, body: usage, exportValue: usage },
  activeStatusColumn<FacilityRow>(),
];

const filters: ResourceFilter<FacilityRow>[] = [
  {
    field: "kind",
    placeholder: "Semua Jenis",
    options: Object.entries(FACILITY_KIND).map(([value, label]) => ({ value, label })),
  },
  activeStatusFilter<FacilityRow>(),
];

export function FacilityTable({ rows }: { rows: FacilityRow[] }) {
  return (
    <ResourceTable
      title="Fasilitas"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari nama fasilitas…"
      itemLabel={(r) => `fasilitas ${r.name}`}
      createHref="/admin/master/fasilitas/baru"
      createLabel="Tambah Fasilitas"
      editHref={(r) => `/admin/master/fasilitas/${r.id}/edit`}
      deleteAction={deleteFacilityAction}
      deleteMessage={(r) => `Hapus fasilitas ${r.name}?`}
      exportFileName="fasilitas"
      info={{
        title: "Tentang fasilitas",
        items: [
          "Fasilitas dalam kamar bisa dijadikan fasilitas standar tipe kamar atau tambahan per kamar.",
          "Fasilitas yang masih dipakai tidak bisa dihapus. Nonaktifkan saja agar tidak bisa dipilih lagi.",
        ],
      }}
      emptyTitle="Belum ada fasilitas"
    />
  );
}
