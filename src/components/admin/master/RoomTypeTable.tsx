"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { activeStatusColumn, activeStatusFilter, countLabel } from "@/components/crud/presets";
import { formatRupiah } from "@/lib/utils/format";
import { deleteRoomTypeAction } from "@/server/actions/room-types";
import type { RoomTypeRow } from "@/server/queries/room-types";

const columns: ResourceColumn<RoomTypeRow>[] = [
  { field: "name", header: "Nama Tipe", sortable: true, body: (r) => <span className="font-medium">{r.name}</span> },
  {
    field: "basePrice",
    header: "Harga Dasar / Bulan",
    sortable: true,
    searchable: false,
    body: (r) => formatRupiah(r.basePrice),
  },
  {
    field: "sizeSqm",
    header: "Luas",
    sortable: true,
    searchable: false,
    body: (r) => (r.sizeSqm ? `${r.sizeSqm.toLocaleString("id-ID")} m²` : "—"),
  },
  { field: "capacity", header: "Kapasitas", sortable: true, searchable: false, body: (r) => `${r.capacity} orang` },
  {
    field: "facilities",
    header: "Fasilitas Standar",
    body: (r) => (r.facilities ? <span className="cell-clamp">{r.facilities}</span> : "—"),
  },
  {
    field: "roomCount",
    header: "Jumlah Kamar",
    sortable: true,
    searchable: false,
    body: (r) => countLabel(r.roomCount, "kamar"),
  },
  activeStatusColumn<RoomTypeRow>(),
];

const filters: ResourceFilter<RoomTypeRow>[] = [activeStatusFilter<RoomTypeRow>()];

export function RoomTypeTable({ rows }: { rows: RoomTypeRow[] }) {
  return (
    <ResourceTable
      title="Tipe Kamar"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari nama tipe, fasilitas…"
      itemLabel={(r) => `tipe ${r.name}`}
      createHref="/admin/master/tipe-kamar/baru"
      createLabel="Tambah Tipe"
      editHref={(r) => `/admin/master/tipe-kamar/${r.id}/edit`}
      deleteAction={deleteRoomTypeAction}
      deleteMessage={(r) => `Hapus tipe kamar ${r.name}?`}
      exportFileName="tipe-kamar"
      info={{
        title: "Tentang tipe kamar",
        items: [
          "Harga dasar & fasilitas standar otomatis berlaku untuk semua kamar bertipe ini.",
          "Tipe yang masih dipakai kamar tidak bisa dihapus. Nonaktifkan saja agar tidak bisa dipilih lagi.",
        ],
      }}
      emptyTitle="Belum ada tipe kamar"
    />
  );
}
