import Link from "next/link";
import { notFound } from "next/navigation";
import { LeaseDetailActions } from "@/components/admin/LeaseDetailActions";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getLeaseDetail, type LeaseDetail } from "@/server/queries/leases";

export const metadata = { title: "Detail Kontrak" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });

/** "Rp 10.000 per hari setelah masa tenggang (maks. Rp 100.000)" */
function lateFeeText(l: LeaseDetail): string {
  if (l.lateFeeAmount <= 0) return "Tanpa denda";
  const max = l.lateFeeMax ? ` (maks. ${formatRupiah(l.lateFeeMax)})` : "";
  switch (l.lateFeeType) {
    case "PER_DAY":
      return `${formatRupiah(l.lateFeeAmount)} per hari terlambat${max}`;
    case "PERCENTAGE":
      return `${l.lateFeeAmount}% dari tagihan${max}`;
    default:
      return `${formatRupiah(l.lateFeeAmount)} sekali`;
  }
}

/** "120 hari lagi" / "Berakhir hari ini" / "Lewat 3 hari" */
function remainingText(daysLeft: number, term: LeaseDetail["term"]): string {
  if (daysLeft < 0) {
    return term === "MONTHLY"
      ? `Lewat ${-daysLeft} hari: sewa bulan berikutnya belum dibayar`
      : `Lewat ${-daysLeft} hari dari tanggal akhir`;
  }
  if (daysLeft === 0) return "Berakhir hari ini";
  return `${daysLeft} hari lagi`;
}

export default async function LeaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const lease = await getLeaseDetail(id);
  if (!lease) notFound();
  const d = lease.depositDetail;
  const closed = lease.status === "ENDED" || lease.status === "TERMINATED";

  return (
    <>
      <PageHeader
        title={`Kontrak ${lease.contractNumber}`}
        subtitle={`${lease.tenantName} · Kamar ${lease.roomCode}`}
        actions={<LeaseDetailActions lease={lease} />}
      />

      <div className="grid">
        <section className="col-12 lg:col-6">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Ringkasan Kontrak
              <StatusBadge kind="lease" value={lease.status} />
            </h2>
            <dl className="detail-list">
              <dt>Penghuni</dt>
              <dd>
                <Link href={`/admin/penghuni/${lease.tenant.id}`} className="no-underline">
                  {lease.tenant.name}
                </Link>
                {lease.tenant.phone && <span className="block text-sm text-500 font-normal">{lease.tenant.phone}</span>}
              </dd>
              <dt>Kamar</dt>
              <dd>
                {lease.room.code} · {lease.room.typeName} · Lantai {lease.room.floor}
              </dd>
              <dt>Jenis Kontrak</dt>
              <dd>
                {lease.term === "MONTHLY" ? (
                  <>
                    Bulanan
                    <span className="block text-sm text-500 font-normal">
                      Diperpanjang sebulan setiap kali sewa dibayar
                    </span>
                  </>
                ) : (
                  `Durasi tetap ${lease.durationMonths} bulan`
                )}
              </dd>
              <dt>Mulai</dt>
              <dd>{longDate(lease.startDate)}</dd>
              <dt>{lease.term === "MONTHLY" ? "Berlaku Sampai" : "Berakhir"}</dt>
              <dd>{longDate(lease.endDate)}</dd>
              {lease.daysLeft !== null && (
                <>
                  <dt>Sisa Waktu</dt>
                  <dd className={lease.endAlert === "OVERDUE" ? "text-red-500" : lease.endAlert === "SOON" ? "text-orange-500" : undefined}>
                    {remainingText(lease.daysLeft, lease.term)}
                  </dd>
                </>
              )}
              {closed && lease.terminatedAt && (
                <>
                  <dt>{lease.status === "ENDED" ? "Tanggal Keluar" : "Tanggal Diputus"}</dt>
                  <dd>{longDate(lease.terminatedAt)}</dd>
                </>
              )}
              {lease.terminationReason && (
                <>
                  <dt>{lease.status === "TERMINATED" ? "Alasan" : "Catatan Akhir"}</dt>
                  <dd className="white-space-pre-line">{lease.terminationReason}</dd>
                </>
              )}
              <dt>Dibuat</dt>
              <dd>{formatDate(lease.createdAt)}</dd>
            </dl>
          </div>
        </section>

        <section className="col-12 lg:col-6 flex flex-column gap-3">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">Biaya & Jatuh Tempo</h2>
            <dl className="detail-list">
              <dt>Sewa per Bulan</dt>
              <dd className="text-lg font-bold">{formatRupiah(lease.monthlyRent)}</dd>
              <dt>Jatuh Tempo</dt>
              <dd>Setiap tanggal {lease.billingDay}</dd>
              <dt>Masa Tenggang</dt>
              <dd>{lease.gracePeriodDays > 0 ? `${lease.gracePeriodDays} hari` : "Tanpa masa tenggang"}</dd>
              <dt>Denda Terlambat</dt>
              <dd>{lateFeeText(lease)}</dd>
            </dl>
          </div>

          <div className="app-card detail-card flex-1">
            <h2 className="detail-card__title">
              Deposit
              {d && <StatusBadge kind="deposit" value={d.status} />}
            </h2>
            {d ? (
              <dl className="detail-list">
                <dt>Nominal</dt>
                <dd>{formatRupiah(d.amount)}</dd>
                {d.receivedAt && (
                  <>
                    <dt>Diterima</dt>
                    <dd>{formatDate(d.receivedAt)}</dd>
                  </>
                )}
                {d.settledAt && (
                  <>
                    <dt>Potongan</dt>
                    <dd>
                      {d.deductionAmount > 0 ? formatRupiah(d.deductionAmount) : "Tidak ada"}
                      {d.deductionNote && <span className="block text-sm text-500 font-normal">{d.deductionNote}</span>}
                    </dd>
                    <dt>Dikembalikan</dt>
                    <dd>{formatRupiah(d.refundedAmount)}</dd>
                    <dt>Diselesaikan</dt>
                    <dd>{formatDate(d.settledAt)}</dd>
                  </>
                )}
              </dl>
            ) : (
              <p className="m-0 text-500">Kontrak ini tanpa deposit.</p>
            )}
          </div>
        </section>

        <section className="col-12">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">
              <span className="flex align-items-center gap-3">
                Tagihan
                {lease.openInvoices > 0 && (
                  <span className="text-sm font-medium text-red-500">{lease.openInvoices} belum lunas</span>
                )}
              </span>
              <Link href={`/admin/tagihan/baru?kontrak=${lease.id}`} className="text-sm font-medium no-underline">
                <i className="pi pi-plus text-xs mr-1" aria-hidden />
                Buat Tagihan
              </Link>
            </h2>
            {lease.invoices.length === 0 ? (
              <EmptyState icon="pi pi-file" title="Belum ada tagihan" description="Tagihan bulanan kontrak ini akan tampil di sini." />
            ) : (
              <ul className="panel-list">
                {lease.invoices.map((inv) => (
                  <li key={inv.id}>
                    <div className="flex-1 min-w-0">
                      <Link href={`/admin/tagihan/${inv.id}`} className="block font-medium text-900 no-underline">
                        {inv.invoiceNumber}
                      </Link>
                      <span className="block text-sm text-600">
                        {inv.periodStart && `Periode ${formatDate(inv.periodStart, { month: "long", year: "numeric" })} · `}
                        Jatuh tempo {formatDate(inv.dueDate)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block font-semibold text-900 white-space-nowrap">{formatRupiah(inv.total)}</span>
                      {inv.outstanding > 0 && inv.outstanding < inv.total && (
                        <span className="block text-sm text-500">Sisa {formatRupiah(inv.outstanding)}</span>
                      )}
                    </div>
                    <StatusBadge kind="invoice" value={inv.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {lease.notes && (
          <section className="col-12">
            <div className="app-card detail-card">
              <h2 className="detail-card__title">Catatan Kontrak</h2>
              <p className="m-0 white-space-pre-line">{lease.notes}</p>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
