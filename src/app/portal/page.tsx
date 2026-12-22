import Link from "next/link";
import { PortalGreeting } from "@/components/portal/PortalGreeting";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireRole } from "@/lib/auth-guard";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getTenantHome } from "@/server/queries/portal";
import { getShellNotifications } from "@/server/queries/shell";

export const metadata = { title: "Beranda" };

export default async function PortalHomePage() {
  const user = await requireRole("TENANT");
  const [home, notifications] = await Promise.all([getTenantHome(user.id), getShellNotifications(user.id)]);
  const { announcements, lease, invoice, complaints } = home;

  const invoiceMonth = invoice
    ? formatDate(invoice.periodStart ?? invoice.issueDate, { month: "long", year: "numeric" })
    : null;

  return (
    <div className="portal-home grid">
      <div className="col-12">
        <PortalGreeting name={user.name ?? "Penghuni"} notifications={notifications} />
      </div>

      {/* Papan pengumuman */}
      {announcements.map((a) => (
        <div key={a.id} className="col-12">
          <Link href="/portal/pengumuman" className="announcement no-underline">
            <strong>{a.title}:</strong> {a.content}
          </Link>
        </div>
      ))}

      <div className="col-12 lg:col-6 flex flex-column gap-3">
        {/* Kamar saya */}
        {lease ? (
          <div className="app-card p-3 flex align-items-center justify-content-between gap-3">
            <div>
              <span className="block text-lg font-semibold text-900">Kamar {lease.roomCode}</span>
              <span className="block text-600">
                {lease.roomTypeName} · kontrak s.d. {formatDate(lease.endDate)}
              </span>
            </div>
            <StatusBadge kind="lease" value={lease.status} />
          </div>
        ) : (
          <div className="app-card">
            <EmptyState icon="pi pi-home" title="Belum ada kontrak aktif" description="Hubungi pengelola kos." />
          </div>
        )}

        {/* Tagihan bulan ini */}
        <section>
          <h2 className="section-title">Tagihan Bulan Ini</h2>
          {invoice ? (
            <div className="app-card app-card--highlight p-3">
              <div className="flex align-items-center justify-content-between gap-2 mb-2">
                <span className="text-700">Tagihan {invoiceMonth}</span>
                <StatusBadge kind="invoice" value={invoice.status} />
              </div>
              <div className="text-3xl font-bold text-900 mb-1">
                {formatRupiah(invoice.outstanding > 0 ? invoice.outstanding : invoice.total)}
              </div>
              <span className="block text-600 mb-3">Batas tanggal, {formatDate(invoice.dueDate, { dateStyle: "long" })}</span>
              {invoice.outstanding > 0 && invoice.awaitingVerification ? (
                <Link
                  href={`/portal/tagihan/${invoice.id}`}
                  className="p-button p-component p-button-outlined w-full justify-content-center no-underline"
                >
                  <i className="pi pi-clock mr-2" aria-hidden />
                  Pembayaran sedang diperiksa
                </Link>
              ) : invoice.outstanding > 0 ? (
                <Link
                  href={`/portal/tagihan/${invoice.id}`}
                  className="p-button p-component w-full justify-content-center no-underline"
                >
                  Bayar Tagihan
                </Link>
              ) : (
                <span className="flex align-items-center gap-2 text-green-700 font-medium">
                  <i className="pi pi-check-circle" aria-hidden /> Tagihan sudah lunas
                </span>
              )}
            </div>
          ) : (
            <div className="app-card">
              <EmptyState icon="pi pi-file" title="Belum ada tagihan" />
            </div>
          )}
        </section>
      </div>

      {/* Komplain / ticketing */}
      <section className="col-12 lg:col-6">
        <h2 className="section-title">Sistem Komplain - Ticketing</h2>
        <div className="app-card">
          <div className="p-3">
            <Link
              href="/portal/komplain/baru"
              className="p-button p-component p-button-outlined w-full justify-content-center no-underline"
            >
              <i className="pi pi-pen-to-square mr-2" aria-hidden />
              Buat Laporan / Komplain Baru
            </Link>
          </div>
          {complaints.length === 0 ? (
            <p className="text-600 text-center px-3 pb-3 m-0">Belum ada laporan.</p>
          ) : (
            <ul className="panel-list">
              {complaints.map((c) => (
                <li key={c.id}>
                  <Link href={`/portal/komplain/${c.id}`} className="flex-1 min-w-0 no-underline">
                    <span className="block font-medium text-900">{c.title}</span>
                    {c.roomCode && <span className="block text-sm text-600">Kamar {c.roomCode}</span>}
                  </Link>
                  <StatusBadge kind="complaint" value={c.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
