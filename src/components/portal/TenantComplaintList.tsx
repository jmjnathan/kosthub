import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils/format";
import type { TenantComplaintRow } from "@/server/queries/complaints";

/** Daftar komplain penghuni, tampilannya sama dengan daftar tagihan (kartu yang bisa diklik) */
export function TenantComplaintList({ rows }: { rows: TenantComplaintRow[] }) {
  return (
    <ul className="tenant-invoices app-card">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/portal/komplain/${r.id}`} className="tenant-invoice">
            <span className="min-w-0 flex-1">
              <span className="tenant-invoice__title ticket-text">{r.title}</span>
              <span className="tenant-invoice__meta">
                {r.ticketNumber} · {r.category} · {formatDate(r.createdAt)}
              </span>
              {r.needsRating && (
                <span className="tenant-invoice__note">
                  <i className="pi pi-star" aria-hidden />
                  Beri penilaian
                </span>
              )}
            </span>
            <span className="tenant-invoice__side">
              <StatusBadge kind="complaint" value={r.status} />
            </span>
            <i className="pi pi-angle-right text-500" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
