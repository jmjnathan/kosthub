"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { MenuItem } from "primereact/menuitem";
import { deleteMessage, usePaymentActions } from "@/components/admin/PaymentStatusActions";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PAYMENT_METHOD, PAYMENT_STATUS } from "@/constants/status";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { deletePaymentAction } from "@/server/actions/payments";
import type { PaymentRow } from "@/server/queries/payments";

const detailHref = (r: PaymentRow) => `/admin/pembayaran/${r.id}`;
const monthLabel = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });
const senderText = (r: PaymentRow) => [r.senderBankName, r.senderAccountName].filter(Boolean).join(" · ");

const columns: ResourceColumn<PaymentRow>[] = [
  {
    field: "date",
    header: "Tanggal",
    sortable: true,
    searchable: false,
    body: (r) => (
      <Link href={detailHref(r)} className="font-medium no-underline text-color hover:text-primary white-space-nowrap">
        {formatDate(r.date)}
      </Link>
    ),
    exportValue: (r) => formatDate(r.date),
  },
  {
    field: "invoiceNumber",
    header: "Tagihan",
    sortable: true,
    body: (r) => (
      <Link href={`/admin/tagihan/${r.invoiceId}`} className="no-underline text-color hover:text-primary white-space-nowrap">
        {r.invoiceNumber}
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
    body: (r) => r.roomCode ?? <span className="text-400">—</span>,
  },
  {
    field: "method",
    header: "Metode",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <span className="block white-space-nowrap">
          {PAYMENT_METHOD[r.method]}
          {r.hasProof && <i className="pi pi-image text-500 ml-2" title="Ada foto bukti" aria-label="Ada foto bukti" />}
        </span>
        {senderText(r) && <span className="block text-sm text-500">{senderText(r)}</span>}
      </>
    ),
    exportValue: (r) => PAYMENT_METHOD[r.method],
  },
  { field: "senderBankName", header: "Bank Pengirim", hidden: true },
  { field: "senderAccountName", header: "Nama Rekening", hidden: true },
  {
    field: "amount",
    header: "Jumlah",
    sortable: true,
    searchable: false,
    body: (r) => <span className="font-medium white-space-nowrap">{formatRupiah(r.amount)}</span>,
  },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="payment" value={r.status} />,
    exportValue: (r) => PAYMENT_STATUS[r.status].label,
  },
];

const statusFilter: ResourceFilter<PaymentRow> = {
  field: "status",
  placeholder: "Semua Status",
  options: Object.entries(PAYMENT_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
};

const methodFilter: ResourceFilter<PaymentRow> = {
  field: "method",
  placeholder: "Semua Metode",
  options: Object.entries(PAYMENT_METHOD).map(([value, label]) => ({ value, label })),
};

export function PaymentTable({ rows }: { rows: PaymentRow[] }) {
  const router = useRouter();
  const paymentActions = usePaymentActions();

  // Pilihan bulan dari data, terbaru di atas
  const filters = useMemo<ResourceFilter<PaymentRow>[]>(() => {
    const months = Array.from(new Set(rows.map((r) => r.month))).sort().reverse();
    return [
      statusFilter,
      methodFilter,
      { field: "month", placeholder: "Semua Bulan", options: months.map((m) => ({ value: m, label: monthLabel(m) })) },
    ];
  }, [rows]);

  function statusActions(r: PaymentRow): MenuItem[] {
    const items: MenuItem[] = [{ label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) }];
    if (r.verifiable) {
      items.push({ label: "Verifikasi", icon: "pi pi-check-circle", command: () => paymentActions.verify(r) });
    }
    if (r.rejectable) {
      items.push({ label: "Tolak", icon: "pi pi-times-circle", command: () => paymentActions.reject(r) });
    }
    return items;
  }

  return (
    <>
      <ResourceTable
        title="Pembayaran"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari no. tagihan, penghuni, kamar, rekening…"
        itemLabel={(r) => `pembayaran ${formatRupiah(r.amount)} dari ${r.tenantName}`}
        createHref="/admin/pembayaran/baru"
        createLabel="Catat Pembayaran"
        editHref={(r) => `/admin/pembayaran/${r.id}/edit`}
        canEdit={(r) => r.editable}
        deleteAction={deletePaymentAction}
        canDelete={(r) => r.deletable}
        deleteMessage={deleteMessage}
        rowActions={statusActions}
        exportFileName="pembayaran"
        info={{
          title: "Cara kerja pembayaran",
          items: [
            "Pembayaran terverifikasi langsung mengurangi sisa tagihan; tagihan otomatis Lunas saat sisanya Rp 0.",
            "Yang menunggu verifikasi tampil paling atas. Cocokkan dengan mutasi rekening, lalu Verifikasi atau Tolak dari menu ⋮.",
          ],
        }}
        emptyTitle="Belum ada pembayaran"
      />
      {paymentActions.dialog}
    </>
  );
}
