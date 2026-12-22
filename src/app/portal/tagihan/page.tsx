import { TenantInvoiceList } from "@/components/portal/TenantInvoiceList";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/auth-guard";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getTenantInvoices } from "@/server/queries/portal";

export const metadata = { title: "Tagihan Saya" };

export default async function TenantInvoicesPage() {
  const user = await requireRole("TENANT");
  const { open, history, totalOutstanding } = await getTenantInvoices(user.id);
  const nextDue = open[0];

  return (
    <>
      <PageHeader title="Tagihan Saya" />

      <div className="grid">
        <div className="col-12">
          <div className={`app-card p-3 ${open.length > 0 ? "app-card--highlight" : ""}`}>
            {open.length > 0 ? (
              <>
                <span className="block text-700">Total belum dibayar</span>
                <span className="block text-3xl font-bold text-900 my-1">{formatRupiah(totalOutstanding)}</span>
                <span className="block text-600">
                  {open.length} tagihan · jatuh tempo terdekat {formatDate(nextDue.dueDate, { dateStyle: "long" })}
                </span>
              </>
            ) : (
              <span className="flex align-items-center gap-2 text-green-700 font-medium">
                <i className="pi pi-check-circle text-xl" aria-hidden />
                Tidak ada tagihan yang perlu dibayar.
              </span>
            )}
          </div>
        </div>

        {/* Kosong → cukup kartu "Tidak ada tagihan yang perlu dibayar" di atas */}
        {open.length > 0 && (
          <section className="col-12">
            <h2 className="section-title">Belum Lunas</h2>
            <TenantInvoiceList rows={open} />
          </section>
        )}

        <section className="col-12">
          <h2 className="section-title">Riwayat</h2>
          {history.length > 0 ? (
            <TenantInvoiceList rows={history} />
          ) : (
            <div className="app-card">
              <EmptyState icon="pi pi-history" title="Belum ada riwayat" description="Tagihan yang sudah lunas tampil di sini." />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
