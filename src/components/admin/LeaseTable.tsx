"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MenuItem } from "primereact/menuitem";
import { Tag } from "primereact/tag";
import { useLeaseStatusActions } from "@/components/admin/LeaseStatusActions";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LEASE_STATUS } from "@/constants/status";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { LEASE_TERMS, LEASE_TERM_LABEL } from "@/lib/validations/lease";
import { deleteLeaseAction } from "@/server/actions/leases";
import type { LeaseEndAlert, LeaseRow } from "@/server/queries/leases";

const detailHref = (r: LeaseRow) => `/admin/kontrak/${r.id}`;
const period = (r: LeaseRow) => `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`;

const END_ALERT: Record<LeaseEndAlert, string> = {
  SOON: "Berakhir ≤ 30 hari",
  OVERDUE: "Lewat tanggal akhir",
};

/** Penanda di bawah periode: "12 hari lagi" (kuning) atau "Lewat 3 hari" (merah) */
function EndAlertTag({ row }: { row: LeaseRow }) {
  if (row.endAlert === null || row.daysLeft === null) return null;
  const overdue = row.endAlert === "OVERDUE";
  // Kontrak bulanan lewat tanggal = sewa bulan berikutnya belum dibayar
  const overdueText = row.term === "MONTHLY" ? `Belum diperpanjang ${-row.daysLeft} hari` : `Lewat ${-row.daysLeft} hari`;
  const text = overdue ? overdueText : row.daysLeft === 0 ? "Berakhir hari ini" : `${row.daysLeft} hari lagi`;
  return <Tag value={text} severity={overdue ? "danger" : "warning"} className="mt-1" />;
}

const columns: ResourceColumn<LeaseRow>[] = [
  {
    field: "contractNumber",
    header: "No. Kontrak",
    sortable: true,
    body: (r) => (
      <Link href={detailHref(r)} className="font-medium no-underline text-color hover:text-primary">
        {r.contractNumber}
      </Link>
    ),
  },
  {
    field: "tenantName",
    header: "Penghuni",
    sortable: true,
    body: (r) => (
      <Link href={`/admin/penghuni/${r.tenantId}`} className="no-underline text-color hover:text-primary">
        {r.tenantName}
      </Link>
    ),
  },
  {
    field: "roomCode",
    header: "Kamar",
    sortable: true,
    body: (r) => (
      <>
        <span className="block font-medium">{r.roomCode}</span>
        <span className="block text-sm text-500">{r.typeName}</span>
      </>
    ),
  },
  { field: "typeName", header: "Tipe Kamar", hidden: true },
  {
    field: "startDate",
    header: "Periode",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <span className="block white-space-nowrap">{period(r)}</span>
        <EndAlertTag row={r} />
      </>
    ),
    exportValue: period,
  },
  {
    field: "termLabel",
    header: "Jenis",
    sortable: true,
    searchable: false,
    body: (r) =>
      r.term === "MONTHLY" ? <Tag value={r.termLabel} severity="info" rounded /> : <span>{r.termLabel}</span>,
  },
  {
    field: "monthlyRent",
    header: "Sewa / Bulan",
    sortable: true,
    searchable: false,
    body: (r) => formatRupiah(r.monthlyRent),
  },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="lease" value={r.status} />,
    exportValue: (r) => LEASE_STATUS[r.status].label,
  },
];

const filters: ResourceFilter<LeaseRow>[] = [
  {
    field: "status",
    placeholder: "Semua Status",
    options: Object.entries(LEASE_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  },
  {
    field: "endAlert",
    placeholder: "Semua Masa Kontrak",
    options: Object.entries(END_ALERT).map(([value, label]) => ({ value, label })),
  },
  {
    field: "term",
    placeholder: "Semua Jenis Kontrak",
    options: LEASE_TERMS.map((value) => ({ value, label: LEASE_TERM_LABEL[value] })),
  },
];

export function LeaseTable({ rows }: { rows: LeaseRow[] }) {
  const router = useRouter();
  const leaseActions = useLeaseStatusActions();

  function statusActions(r: LeaseRow): MenuItem[] {
    const items: MenuItem[] = [{ label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) }];
    if (r.status === "PENDING") {
      items.push(
        { label: "Aktifkan", icon: "pi pi-play", command: () => leaseActions.activate(r) },
        { label: "Batalkan Kontrak", icon: "pi pi-times-circle", command: () => leaseActions.end(r) },
      );
    }
    if (r.status === "ACTIVE") {
      items.push({ label: "Akhiri Kontrak", icon: "pi pi-sign-out", command: () => leaseActions.end(r) });
    }
    return items;
  }

  return (
    <>
      <ResourceTable
        title="Kontrak"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari no. kontrak, penghuni, kamar…"
        itemLabel={(r) => `kontrak ${r.contractNumber}`}
        createHref="/admin/kontrak/baru"
        createLabel="Buat Kontrak"
        editHref={(r) => `/admin/kontrak/${r.id}/edit`}
        canEdit={(r) => r.status === "PENDING" || r.status === "ACTIVE"}
        deleteAction={deleteLeaseAction}
        canDelete={(r) => r.deletable}
        deleteMessage={(r) => `Hapus kontrak ${r.contractNumber} (${r.tenantName}, kamar ${r.roomCode})?`}
        rowActions={statusActions}
        exportFileName="kontrak"
        info={{
          title: "Cara kerja kontrak",
          items: [
            "Kontrak bulanan diperpanjang sebulan setiap kali sewa dibayar. Kontrak durasi tetap (mis. 12 bulan) tidak bertambah saat dibayar.",
            "Tanggal mulai hari ini atau sebelumnya → langsung Aktif (kamar Terisi). Kontrak yang berakhir tetap tersimpan sebagai riwayat dan kamarnya kembali Tersedia.",
          ],
        }}
        emptyTitle="Belum ada kontrak"
      />
      {leaseActions.dialog}
    </>
  );
}
