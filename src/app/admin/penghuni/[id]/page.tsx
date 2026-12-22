import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { GENDER } from "@/constants/status";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getTenantDetail } from "@/server/queries/tenants";

export const metadata = { title: "Detail Penghuni" };

const dash = (v: string | null | undefined) => (v ? v : "—");

export default async function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await getTenantDetail(id);
  if (!tenant) notFound();
  const v = tenant.values;

  const birth = [v.birthPlace, v.birthDate && formatDate(v.birthDate, { day: "numeric", month: "long", year: "numeric" })]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <PageHeader
        title={v.name}
        subtitle={`@${v.username} · Terdaftar sejak ${formatDate(tenant.joinedAt)}`}
        actions={[
          <Link
            key="edit"
            href={`/admin/penghuni/${tenant.id}/edit?kembali=detail`}
            className="p-button p-component p-button-secondary p-button-outlined no-underline"
          >
            <i className="pi pi-pencil mr-2" aria-hidden />
            Ubah Data
          </Link>,
          !tenant.hasOpenLease && (
            <Link key="lease" href={`/admin/kontrak/baru?penghuni=${tenant.id}`} className="p-button p-component no-underline">
              <i className="pi pi-file-edit mr-2" aria-hidden />
              Buat Kontrak
            </Link>
          ),
        ].filter(Boolean)}
      />

      <div className="grid">
        <section className="col-12 lg:col-7">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Data Diri
              <StatusBadge kind="active" value={tenant.isActive ? "ACTIVE" : "INACTIVE"} />
            </h2>
            <dl className="detail-list">
              <dt>No. HP / WhatsApp</dt>
              <dd>{dash(v.phone)}</dd>
              <dt>Email</dt>
              <dd>{v.email}</dd>
              <dt>NIK</dt>
              <dd>{dash(v.nik)}</dd>
              <dt>Jenis Kelamin</dt>
              <dd>{v.gender ? GENDER[v.gender] : "—"}</dd>
              <dt>Tempat, Tanggal Lahir</dt>
              <dd>{dash(birth)}</dd>
              <dt>Pekerjaan</dt>
              <dd>{dash(v.occupation)}</dd>
              <dt>Kampus / Kantor</dt>
              <dd>{dash(v.institution)}</dd>
              <dt>Alamat Asal</dt>
              <dd className="white-space-pre-line">{dash(v.originAddress)}</dd>
              <dt>No. Kendaraan</dt>
              <dd>{dash(v.vehiclePlate)}</dd>
              <dt>Login Terakhir</dt>
              <dd>
                {tenant.lastLoginAt
                  ? formatDate(tenant.lastLoginAt, { dateStyle: "medium", timeStyle: "short" })
                  : "Belum pernah login"}
              </dd>
              {v.notes && (
                <>
                  <dt>Catatan Internal</dt>
                  <dd className="white-space-pre-line">{v.notes}</dd>
                </>
              )}
            </dl>
          </div>
        </section>

        <section className="col-12 lg:col-5 flex flex-column gap-3">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">Kontak Darurat</h2>
            {v.emergencyContactName || v.emergencyContactPhone ? (
              <dl className="detail-list">
                <dt>Nama</dt>
                <dd>{dash(v.emergencyContactName)}</dd>
                <dt>No. Telepon</dt>
                <dd>{dash(v.emergencyContactPhone)}</dd>
                <dt>Hubungan</dt>
                <dd>{dash(v.emergencyContactRelation)}</dd>
              </dl>
            ) : (
              <p className="m-0 text-500">Belum diisi.</p>
            )}
          </div>

          <div className="app-card detail-card flex-1">
            <h2 className="detail-card__title">Tagihan</h2>
            <dl className="detail-list">
              <dt>Belum lunas</dt>
              <dd className={tenant.unpaid.count > 0 ? "text-red-500" : undefined}>
                {tenant.unpaid.count > 0
                  ? `${tenant.unpaid.count} tagihan · ${formatRupiah(tenant.unpaid.amount)}`
                  : "Tidak ada"}
              </dd>
            </dl>
            {tenant.recentInvoices.length > 0 && (
              <ul className="panel-list mt-3">
                {tenant.recentInvoices.map((inv) => (
                  <li key={inv.id}>
                    <div className="flex-1 min-w-0">
                      <Link href={`/admin/tagihan/${inv.id}`} className="block font-medium text-900 no-underline">
                        {inv.invoiceNumber}
                      </Link>
                      <span className="block text-sm text-600">Jatuh tempo {formatDate(inv.dueDate)}</span>
                    </div>
                    <span className="font-semibold text-900 white-space-nowrap">{formatRupiah(inv.total)}</span>
                    <StatusBadge kind="invoice" value={inv.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="col-12">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">Riwayat Kontrak</h2>
            {tenant.leases.length === 0 ? (
              <EmptyState icon="pi pi-file" title="Belum ada kontrak" description="Buat kontrak untuk menempatkan penghuni di kamar." />
            ) : (
              <ul className="panel-list">
                {tenant.leases.map((l) => (
                  <li key={l.id}>
                    <div className="flex-1 min-w-0">
                      <Link href={`/admin/kontrak/${l.id}`} className="block font-medium text-900 no-underline hover:text-primary">
                        {l.contractNumber} · Kamar {l.roomCode}
                      </Link>
                      <span className="block text-sm text-600">
                        {formatDate(l.startDate)} – {formatDate(l.endDate)} · {formatRupiah(l.monthlyRent)}/bulan
                      </span>
                    </div>
                    <StatusBadge kind="lease" value={l.status} />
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
