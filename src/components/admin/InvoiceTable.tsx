"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import type { MenuItem } from "primereact/menuitem";
import { Tag } from "primereact/tag";
import { GenerateInvoicesButton } from "@/components/admin/GenerateInvoicesButton";
import { useInvoiceActions } from "@/components/admin/InvoiceStatusActions";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { INVOICE_STATUS } from "@/constants/status";
import { isOpenInvoice } from "@/lib/utils/billing";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { deleteInvoiceAction } from "@/server/actions/invoices";
import type { InvoiceKind, InvoiceRow } from "@/server/queries/invoices";

const detailHref = (r: InvoiceRow) => `/admin/tagihan/${r.id}`;
const monthLabel = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });
const periodText = (r: InvoiceRow) =>
  r.periodStart && r.periodEnd ? `${formatDate(r.periodStart)} – ${formatDate(r.periodEnd)}` : "Tagihan lain";

const KIND_LABEL: Record<InvoiceKind, string> = {
  RENT: "Sewa Bulanan",
  OTHER: "Tagihan Lain",
};

/** Penanda di bawah jatuh tempo tagihan yang belum lunas: "Lewat 3 hari" (merah) / "2 hari lagi" (kuning) */
function DueTag({ row }: { row: InvoiceRow }) {
  const days = row.dueInDays;
  if (days === null || days > 3) return null;
  const text = days < 0 ? `Lewat ${-days} hari` : days === 0 ? "Hari ini" : `${days} hari lagi`;
  return <Tag value={text} severity={days < 0 ? "danger" : "warning"} className="mt-1" />;
}

const columns: ResourceColumn<InvoiceRow>[] = [
  {
    field: "invoiceNumber",
    header: "No. Tagihan",
    sortable: true,
    body: (r) => (
      <Link href={detailHref(r)} className="font-medium no-underline text-color hover:text-primary white-space-nowrap">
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
  { field: "contractNumber", header: "No. Kontrak", hidden: true },
  {
    field: "periodStart",
    header: "Periode",
    sortable: true,
    searchable: false,
    body: (r) =>
      r.periodStart ? (
        <>
          <span className="block">{monthLabel(r.month)}</span>
          <span className="block text-sm text-500 white-space-nowrap">{periodText(r)}</span>
        </>
      ) : (
        <span className="text-500">Tagihan lain</span>
      ),
    exportValue: periodText,
  },
  {
    field: "dueDate",
    header: "Jatuh Tempo",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <span className="block white-space-nowrap">{formatDate(r.dueDate)}</span>
        <DueTag row={r} />
      </>
    ),
    exportValue: (r) => formatDate(r.dueDate),
  },
  {
    field: "total",
    header: "Total",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <span className="block font-medium white-space-nowrap">{formatRupiah(r.total)}</span>
        {r.amountPaid > 0 && r.outstanding > 0 && (
          <span className="block text-sm text-500 white-space-nowrap">Sisa {formatRupiah(r.outstanding)}</span>
        )}
      </>
    ),
  },
  { field: "outstanding", header: "Sisa Tagihan", hidden: true, searchable: false },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="invoice" value={r.status} />,
    exportValue: (r) => INVOICE_STATUS[r.status].label,
  },
];

const statusFilter: ResourceFilter<InvoiceRow> = {
  field: "status",
  placeholder: "Semua Status",
  options: Object.entries(INVOICE_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
};

const kindFilter: ResourceFilter<InvoiceRow> = {
  field: "kind",
  placeholder: "Semua Jenis",
  options: Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label })),
};

export function InvoiceTable({ rows, today }: { rows: InvoiceRow[]; today: string }) {
  const router = useRouter();
  const invoiceActions = useInvoiceActions();

  // Pilihan bulan dari data, terbaru di atas (label "Desember 2026" tidak bisa diurutkan sebagai teks)
  const filters = useMemo<ResourceFilter<InvoiceRow>[]>(() => {
    const months = Array.from(new Set(rows.map((r) => r.month))).sort().reverse();
    return [
      statusFilter,
      { field: "month", placeholder: "Semua Bulan", options: months.map((m) => ({ value: m, label: monthLabel(m) })) },
      kindFilter,
    ];
  }, [rows]);

  function statusActions(r: InvoiceRow): MenuItem[] {
    const items: MenuItem[] = [{ label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) }];
    if (isOpenInvoice(r.status) && r.outstanding > 0) {
      items.push({
        label: "Catat Pembayaran",
        icon: "pi pi-wallet",
        command: () => router.push(`/admin/pembayaran/baru?tagihan=${r.id}`),
      });
    }
    if (r.publishable) {
      items.push({ label: "Terbitkan", icon: "pi pi-send", command: () => invoiceActions.publish(r) });
    }
    if (r.voidable) {
      items.push({ label: "Batalkan Tagihan", icon: "pi pi-times-circle", command: () => invoiceActions.voidInvoice(r) });
    }
    return items;
  }

  return (
    <>
      <ResourceTable
        title="Tagihan"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari no. tagihan, penghuni, kamar…"
        itemLabel={(r) => `tagihan ${r.invoiceNumber}`}
        createHref="/admin/tagihan/baru"
        createLabel="Buat Tagihan"
        editHref={(r) => `/admin/tagihan/${r.id}/edit`}
        canEdit={(r) => r.editable}
        deleteAction={deleteInvoiceAction}
        canDelete={(r) => r.deletable}
        deleteMessage={(r) =>
          r.status === "DRAFT"
            ? `Hapus draf tagihan ${r.invoiceNumber} (${r.tenantName})?`
            : `Hapus tagihan ${r.invoiceNumber} yang sudah dibatalkan? Riwayatnya hilang permanen.`
        }
        rowActions={statusActions}
        headerAction={<GenerateInvoicesButton key="generate" today={today} />}
        exportFileName="tagihan"
        info={{
          title: "Cara kerja tagihan",
          items: [
            "Tagihan Bulanan menerbitkan tagihan sewa semua kontrak aktif sekaligus; periode yang sudah ditagih dilewati.",
            "Draf belum terlihat oleh penghuni. Tagihan yang sudah ada pembayarannya tidak bisa diubah atau dibatalkan.",
          ],
        }}
        emptyTitle="Belum ada tagihan"
      />
      {invoiceActions.dialog}
    </>
  );
}
