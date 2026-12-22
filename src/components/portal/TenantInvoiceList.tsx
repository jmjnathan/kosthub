import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { dueInDaysText, dueInDaysTone } from "@/lib/utils/billing";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import type { TenantInvoiceRow } from "@/server/queries/portal";

/** Baris kedua di bawah judul: jatuh tempo (belum lunas) atau tanggal lunas / dibatalkan (riwayat) */
function StatusLine({ row }: { row: TenantInvoiceRow }) {
  if (row.dueInDays !== null) {
    return (
      <span className="tenant-invoice__meta">
        Jatuh tempo {formatDate(row.dueDate)}
        <span className={`font-medium white-space-nowrap ${dueInDaysTone(row.dueInDays)}`}> · {dueInDaysText(row.dueInDays)}</span>
      </span>
    );
  }
  if (row.status === "PAID") {
    return <span className="tenant-invoice__meta">Lunas {row.paidAt ? formatDate(row.paidAt) : ""}</span>;
  }
  return <span className="tenant-invoice__meta">Dibatalkan pengelola, tidak perlu dibayar</span>;
}

/**
 * Daftar tagihan penghuni berupa kartu yang bisa diklik (nyaman di HP).
 * Tagihan belum lunas menampilkan sisa yang harus dibayar; riwayat menampilkan total.
 */
export function TenantInvoiceList({ rows }: { rows: TenantInvoiceRow[] }) {
  return (
    <ul className="tenant-invoices app-card">
      {rows.map((r) => {
        const open = r.dueInDays !== null;
        return (
          <li key={r.id}>
            <Link href={`/portal/tagihan/${r.id}`} className="tenant-invoice">
              <span className="min-w-0 flex-1">
                <span className="tenant-invoice__title">{r.title}</span>
                <span className="tenant-invoice__meta">
                  {r.invoiceNumber}
                  {r.roomCode && ` · Kamar ${r.roomCode}`}
                </span>
                <StatusLine row={r} />
                {r.awaitingVerification && (
                  <span className="tenant-invoice__note">
                    <i className="pi pi-clock" aria-hidden />
                    Pembayaran sedang diperiksa admin
                  </span>
                )}
              </span>
              <span className="tenant-invoice__side">
                <span className="tenant-invoice__amount">{formatRupiah(open ? r.outstanding : r.total)}</span>
                <StatusBadge kind="invoice" value={r.status} />
              </span>
              <i className="pi pi-angle-right text-500" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
