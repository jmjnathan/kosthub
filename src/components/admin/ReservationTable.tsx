"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MenuItem } from "primereact/menuitem";
import { leaseHref, useReservationActions } from "@/components/admin/ReservationStatusActions";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { RESERVATION_STATUS } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import { durationLabel } from "@/lib/validations/reservation";
import type { ReservationRow } from "@/server/queries/reservations";

const detailHref = (r: ReservationRow) => `/admin/reservasi/${r.id}`;

const columns: ResourceColumn<ReservationRow>[] = [
  {
    field: "code",
    header: "No. Reservasi",
    sortable: true,
    body: (r) => (
      <Link href={detailHref(r)} className="font-medium no-underline text-color hover:text-primary white-space-nowrap">
        {r.code}
      </Link>
    ),
  },
  {
    field: "fullName",
    header: "Pemesan",
    sortable: true,
    body: (r) => (
      <>
        <span className="block">{r.fullName}</span>
        <span className="block text-sm text-500">{r.phone}</span>
      </>
    ),
  },
  { field: "phone", header: "No. HP", hidden: true },
  { field: "email", header: "Email", hidden: true },
  { field: "roomCode", header: "Kamar", sortable: true },
  {
    field: "moveInDate",
    header: "Tanggal Masuk",
    sortable: true,
    searchable: false,
    body: (r) => <span className="white-space-nowrap">{formatDate(r.moveInDate)}</span>,
    exportValue: (r) => formatDate(r.moveInDate),
  },
  {
    field: "durationMonths",
    header: "Lama Sewa",
    sortable: true,
    searchable: false,
    body: (r) => durationLabel(r.durationMonths),
    exportValue: (r) => durationLabel(r.durationMonths),
  },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <StatusBadge kind="reservation" value={r.status} />
        {r.status === "APPROVED" && r.holdUntil && (
          <span className="block text-sm text-500 mt-1 white-space-nowrap">s.d. {formatDate(r.holdUntil)}</span>
        )}
      </>
    ),
    exportValue: (r) => RESERVATION_STATUS[r.status].label,
  },
];

const filters: ResourceFilter<ReservationRow>[] = [
  {
    field: "status",
    placeholder: "Semua Status",
    options: Object.entries(RESERVATION_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  },
  { field: "roomCode", placeholder: "Semua Kamar" },
];

export function ReservationTable({ rows }: { rows: ReservationRow[] }) {
  const router = useRouter();
  const actions = useReservationActions();

  function rowActions(r: ReservationRow): MenuItem[] {
    const items: MenuItem[] = [{ label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) }];
    if (r.status === "PENDING") {
      items.push(
        { label: "Setujui", icon: "pi pi-check-circle", command: () => actions.approve(r) },
        { label: "Tolak", icon: "pi pi-times-circle", command: () => actions.decline(r) },
      );
    }
    if (r.status === "APPROVED") {
      items.push(
        { label: "Buat Kontrak", icon: "pi pi-file-edit", command: () => router.push(leaseHref(r)) },
        { label: "Batalkan", icon: "pi pi-times-circle", command: () => actions.decline(r) },
      );
    }
    return items;
  }

  return (
    <>
      <ResourceTable
        title="Reservasi"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari no. reservasi, nama, HP, kamar…"
        itemLabel={(r) => `reservasi ${r.code}`}
        rowActions={rowActions}
        exportFileName="reservasi"
        info={{
          title: "Cara kerja reservasi",
          items: [
            "Reservasi yang menunggu belum menahan kamar. Setelah disetujui, kamar menjadi Dipesan sampai batas waktunya.",
            "Klik Buat Kontrak pada reservasi yang disetujui; akun tamu otomatis menjadi Penghuni.",
          ],
        }}
        emptyTitle="Belum ada reservasi"
      />
      {actions.dialog}
    </>
  );
}
