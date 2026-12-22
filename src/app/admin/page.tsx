import Link from "next/link";
import { AdminStatCards } from "@/components/admin/AdminStatCards";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getAdminStats, getDueInvoices, getOpenComplaints } from "@/server/queries/admin";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const [stats, invoices, complaints] = await Promise.all([getAdminStats(), getDueInvoices(), getOpenComplaints()]);

  return (
    <>
      <AdminStatCards stats={stats} />

      <div className="grid">
        <section className="col-12 xl:col-7">
          <div className="app-card h-full">
            <PanelHeader title="Tagihan Belum Dibayar" href="/admin/tagihan" />
            {invoices.length === 0 ? (
              <EmptyState icon="pi pi-check-circle" title="Semua tagihan sudah lunas" />
            ) : (
              <ul className="panel-list panel-list--wide">
                {invoices.map((inv) => (
                  <li key={inv.id}>
                    <div className="flex-1 min-w-0">
                      <span className="block font-medium text-900">
                        {inv.tenantName} · Kamar {inv.roomCode}
                      </span>
                      <span className="block text-sm text-600">
                        <Link href={`/admin/tagihan/${inv.id}`} className="no-underline">
                          {inv.invoiceNumber}
                        </Link>{" "}
                        · jatuh tempo {formatDate(inv.dueDate)}
                      </span>
                    </div>
                    <span className="font-semibold text-900 white-space-nowrap">{formatRupiah(inv.outstanding)}</span>
                    <StatusBadge kind="invoice" value={inv.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="col-12 xl:col-5">
          <div className="app-card h-full">
            <PanelHeader title="Komplain Terbuka" href="/admin/komplain" />
            {complaints.length === 0 ? (
              <EmptyState icon="pi pi-face-smile" title="Tidak ada komplain terbuka" />
            ) : (
              <ul className="panel-list panel-list--wide">
                {complaints.map((c) => (
                  <li key={c.id}>
                    <Link href={`/admin/komplain/${c.id}`} className="flex-1 min-w-0 no-underline">
                      <span className="block font-medium text-900">{c.title}</span>
                      <span className="block text-sm text-600">
                        {c.ticketNumber} · Kamar {c.roomCode} · {c.category}
                      </span>
                    </Link>
                    <StatusBadge kind="complaint" value={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function PanelHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex align-items-center justify-content-between px-4 py-3">
      <h2 className="text-xl font-bold text-900 m-0">{title}</h2>
      <Link href={href} className="text-sm font-medium no-underline">
        Lihat semua <i className="pi pi-arrow-right text-xs ml-1" aria-hidden />
      </Link>
    </div>
  );
}
