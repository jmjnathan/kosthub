"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { RoomThumb } from "@/components/ui/RoomThumb";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ROOM_STATUS } from "@/constants/status";
import { formatRupiah } from "@/lib/utils/format";
import { deleteRoomAction } from "@/server/actions/rooms";
import type { AdminRoomRow } from "@/server/queries/rooms";

const columns: ResourceColumn<AdminRoomRow>[] = [
  {
    field: "code",
    header: "No. Kamar",
    sortable: true,
    body: (r) => (
      <div className="flex align-items-center gap-3">
        <RoomThumb src={r.coverUrl} alt={`Kamar ${r.code}`} />
        <span className="font-medium">{r.code}</span>
      </div>
    ),
  },
  { field: "typeName", header: "Tipe", sortable: true },
  { field: "price", header: "Harga Sewa", sortable: true, searchable: false, body: (r) => formatRupiah(r.price) },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="room" value={r.status} />,
    exportValue: (r) => ROOM_STATUS[r.status].label,
  },
  {
    field: "tenantName",
    header: "Nama Penghuni",
    body: (r) => r.tenantName ?? <span className="text-400">—</span>,
  },
];

const filters: ResourceFilter<AdminRoomRow>[] = [
  {
    field: "status",
    placeholder: "Semua Status",
    options: Object.entries(ROOM_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  },
  { field: "typeName", placeholder: "Semua Tipe" }, // pilihan diambil otomatis dari data
];

export function RoomTable({ rooms }: { rooms: AdminRoomRow[] }) {
  return (
    <ResourceTable
      title="Manajemen Kamar"
      rows={rooms}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari no. kamar, tipe, penghuni…"
      itemLabel={(r) => `kamar ${r.code}`}
      createHref="/admin/kamar/baru"
      createLabel="Tambah Kamar"
      editHref={(r) => `/admin/kamar/${r.id}/edit`}
      deleteAction={deleteRoomAction}
      deleteMessage={(r) => `Hapus kamar ${r.code}? Kamar tidak akan tampil lagi di katalog.`}
      exportFileName="kamar"
      emptyTitle="Belum ada kamar"
    />
  );
}
