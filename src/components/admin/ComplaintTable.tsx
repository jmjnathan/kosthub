"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MenuItem } from "primereact/menuitem";
import { useComplaintActions } from "@/components/admin/ComplaintStatusActions";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { COMPLAINT_PRIORITY, COMPLAINT_STATUS } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import type { AdminOption, ComplaintRow } from "@/server/queries/complaints";

const detailHref = (r: ComplaintRow) => `/admin/komplain/${r.id}`;
const dash = <span className="text-400">—</span>;

const columns: ResourceColumn<ComplaintRow>[] = [
  {
    field: "ticketNumber",
    header: "No. Tiket",
    sortable: true,
    body: (r) => (
      <Link href={detailHref(r)} className="font-medium no-underline text-color hover:text-primary white-space-nowrap">
        {r.ticketNumber}
      </Link>
    ),
  },
  {
    field: "title",
    header: "Komplain",
    sortable: true,
    body: (r) => (
      <>
        <span className="block">{r.title}</span>
        <span className="block text-sm text-500">{r.category}</span>
      </>
    ),
  },
  { field: "category", header: "Kategori", hidden: true },
  {
    field: "reporterName",
    header: "Penghuni",
    sortable: true,
    body: (r) => (
      <Link href={`/admin/penghuni/${r.reporterId}`} className="no-underline text-color hover:text-primary">
        {r.reporterName}
      </Link>
    ),
  },
  { field: "roomCode", header: "Kamar", sortable: true, body: (r) => r.roomCode ?? dash },
  {
    field: "createdAt",
    header: "Dikirim",
    sortable: true,
    searchable: false,
    body: (r) => <span className="white-space-nowrap">{formatDate(r.createdAt)}</span>,
    exportValue: (r) => formatDate(r.createdAt),
  },
  { field: "assigneeName", header: "Ditangani", sortable: true, body: (r) => r.assigneeName ?? dash },
  {
    field: "priority",
    header: "Prioritas",
    searchable: false,
    body: (r) => <StatusBadge kind="complaintPriority" value={r.priority} />,
    exportValue: (r) => COMPLAINT_PRIORITY[r.priority].label,
  },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="complaint" value={r.status} />,
    exportValue: (r) => COMPLAINT_STATUS[r.status].label,
  },
];

const metaOptions = (map: Record<string, { label: string }>) =>
  Object.entries(map).map(([value, meta]) => ({ value, label: meta.label }));

const filters: ResourceFilter<ComplaintRow>[] = [
  { field: "status", placeholder: "Semua Status", options: metaOptions(COMPLAINT_STATUS) },
  { field: "priority", placeholder: "Semua Prioritas", options: metaOptions(COMPLAINT_PRIORITY) },
  { field: "category", placeholder: "Semua Kategori" },
];

export function ComplaintTable({ rows, admins }: { rows: ComplaintRow[]; admins: AdminOption[] }) {
  const router = useRouter();
  const actions = useComplaintActions(admins);

  function rowActions(r: ComplaintRow): MenuItem[] {
    const items: MenuItem[] = [{ label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) }];
    if (r.status === "RESOLVED") {
      items.push({ label: "Buka Lagi", icon: "pi pi-replay", command: () => actions.reopen(r) });
    } else {
      items.push(
        r.status === "SUBMITTED"
          ? { label: "Proses", icon: "pi pi-play", command: () => actions.handle(r) }
          : { label: "Atur Penanganan", icon: "pi pi-sliders-h", command: () => actions.handle(r) },
        { label: "Selesaikan", icon: "pi pi-check-circle", command: () => actions.resolve(r) },
      );
    }
    return items;
  }

  return (
    <>
      <ResourceTable
        title="Tiket Komplain"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari no. tiket, judul, penghuni, kamar…"
        itemLabel={(r) => `komplain ${r.ticketNumber}`}
        rowActions={rowActions}
        exportFileName="komplain"
        info={{
          title: "Cara kerja komplain",
          items: [
            "Penghuni mengirim komplain dari portal. Yang belum selesai tampil paling atas, mulai dari prioritas tertinggi.",
            "Klik Proses untuk menentukan prioritas dan penanggung jawab, lalu Selesaikan. Penghuni mendapat notifikasi setiap status berubah.",
          ],
        }}
        emptyTitle="Belum ada komplain"
      />
      {actions.dialog}
    </>
  );
}
