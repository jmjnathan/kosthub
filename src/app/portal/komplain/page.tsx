import Link from "next/link";
import { TenantComplaintList } from "@/components/portal/TenantComplaintList";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/auth-guard";
import { getTenantComplaints } from "@/server/queries/complaints";

export const metadata = { title: "Komplain Saya" };

export default async function TenantComplaintsPage() {
  const user = await requireRole("TENANT");
  const { open, closed } = await getTenantComplaints(user.id);

  return (
    <>
      <PageHeader
        title="Komplain Saya"
        actions={
          <Link href="/portal/komplain/baru" className="p-button p-component no-underline">
            <i className="pi pi-plus mr-2" aria-hidden />
            Buat Komplain
          </Link>
        }
      />

      <div className="grid">
        <section className="col-12">
          <h2 className="section-title">Belum Selesai</h2>
          {open.length > 0 ? (
            <TenantComplaintList rows={open} />
          ) : (
            <div className="app-card">
              <EmptyState
                icon="pi pi-face-smile"
                title="Tidak ada komplain yang berjalan"
                description="Ada yang rusak atau mengganggu? Kirim komplain agar pengelola bisa menanganinya."
              />
            </div>
          )}
        </section>

        {closed.length > 0 && (
          <section className="col-12">
            <h2 className="section-title">Sudah Selesai</h2>
            <TenantComplaintList rows={closed} />
          </section>
        )}
      </div>
    </>
  );
}
