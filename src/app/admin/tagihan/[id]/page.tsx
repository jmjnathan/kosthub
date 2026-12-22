import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceDetailActions } from "@/components/admin/InvoiceDetailActions";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoNote } from "@/components/ui/InfoNote";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { INVOICE_ITEM_TYPE, PAYMENT_METHOD } from "@/constants/status";
import { dueInDaysText, dueInDaysTone, isOpenInvoice } from "@/lib/utils/billing";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getInvoiceDetail } from "@/server/queries/invoices";

export const metadata = { title: "Detail Tagihan" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvoiceDetail(id);
  if (!inv) notFound();
  const payable = isOpenInvoice(inv.status) && inv.outstanding > 0;

  return (
    <>
      <PageHeader
        title={`Tagihan ${inv.invoiceNumber}`}
        subtitle={`${inv.tenantName}${inv.lease ? ` · Kamar ${inv.lease.roomCode}` : ""}`}
        actions={<InvoiceDetailActions invoice={inv} />}
      />

      {inv.status === "DRAFT" && (
        <InfoNote
          icon="pi pi-eye-slash"
          title="Masih draf"
          items={["Tagihan ini belum terlihat oleh penghuni. Periksa rinciannya, lalu klik Terbitkan."]}
          className="mb-3"
        />
      )}

      <div className="grid">
        <section className="col-12 lg:col-7">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">Rincian Tagihan</h2>
            <div className="overflow-x-auto">
              <table className="invoice-lines">
                <thead>
                  <tr>
                    <th>Keterangan</th>
                    <th className="num">Jumlah</th>
                    <th className="num">Harga</th>
                    <th className="num">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="block font-medium text-900">{item.description}</span>
                        <span className="block text-sm text-500">{INVOICE_ITEM_TYPE[item.type]}</span>
                      </td>
                      <td className="num">{item.quantity}</td>
                      <td className="num">{formatRupiah(item.unitPrice)}</td>
                      <td className={`num font-medium ${item.amount < 0 ? "text-green-600" : ""}`}>
                        {formatRupiah(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="invoice-totals">
              <dt>Subtotal</dt>
              <dd>{formatRupiah(inv.subtotal)}</dd>
              {inv.lateFee > 0 && (
                <>
                  <dt>Denda</dt>
                  <dd>{formatRupiah(inv.lateFee)}</dd>
                </>
              )}
              {inv.discount > 0 && (
                <>
                  <dt>Diskon</dt>
                  <dd className="text-green-600">−{formatRupiah(inv.discount)}</dd>
                </>
              )}
              <dt className="invoice-totals__grand">Total</dt>
              <dd className="invoice-totals__grand">{formatRupiah(inv.total)}</dd>
              {inv.amountPaid > 0 && (
                <>
                  <dt>Sudah Dibayar</dt>
                  <dd>{formatRupiah(inv.amountPaid)}</dd>
                  <dt>Sisa</dt>
                  <dd className={inv.outstanding > 0 ? "text-red-500 font-semibold" : undefined}>
                    {formatRupiah(inv.outstanding)}
                  </dd>
                </>
              )}
            </dl>
          </div>
        </section>

        <section className="col-12 lg:col-5">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Ringkasan
              <StatusBadge kind="invoice" value={inv.status} />
            </h2>
            <dl className="detail-list">
              <dt>Penghuni</dt>
              <dd>
                <Link href={`/admin/penghuni/${inv.tenant.id}`} className="no-underline">
                  {inv.tenant.name}
                </Link>
                {inv.tenant.phone && <span className="block text-sm text-500 font-normal">{inv.tenant.phone}</span>}
              </dd>
              {inv.lease && (
                <>
                  <dt>Kontrak</dt>
                  <dd>
                    <Link href={`/admin/kontrak/${inv.lease.id}`} className="no-underline">
                      {inv.lease.contractNumber}
                    </Link>
                    <span className="block text-sm text-500 font-normal">
                      Kamar {inv.lease.roomCode} · {inv.lease.typeName}
                    </span>
                  </dd>
                </>
              )}
              <dt>Periode</dt>
              <dd>
                {inv.periodStart && inv.periodEnd
                  ? `${longDate(inv.periodStart)} – ${longDate(inv.periodEnd)}`
                  : "Tagihan lain (bukan sewa)"}
              </dd>
              <dt>Tanggal Terbit</dt>
              <dd>{longDate(inv.issueDate)}</dd>
              <dt>Jatuh Tempo</dt>
              <dd>
                {longDate(inv.dueDate)}
                {inv.dueInDays !== null && (
                  <span className={`block text-sm font-normal ${dueInDaysTone(inv.dueInDays)}`}>
                    {dueInDaysText(inv.dueInDays)}
                  </span>
                )}
              </dd>
              {inv.paidAt && (
                <>
                  <dt>Lunas</dt>
                  <dd>{longDate(inv.paidAt)}</dd>
                </>
              )}
              {inv.voidReason && (
                <>
                  <dt>Alasan Dibatalkan</dt>
                  <dd className="white-space-pre-line">{inv.voidReason}</dd>
                </>
              )}
              <dt>Dibuat</dt>
              <dd>
                {formatDate(inv.createdAt)}
                {inv.isAutoGenerated && (
                  <span className="block text-sm text-500 font-normal">Otomatis dari Tagihan Bulanan</span>
                )}
              </dd>
            </dl>
          </div>
        </section>

        <section className="col-12">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">
              Pembayaran
              {payable && (
                <Link href={`/admin/pembayaran/baru?tagihan=${inv.id}`} className="text-sm font-medium no-underline">
                  <i className="pi pi-plus text-xs mr-1" aria-hidden />
                  Catat Pembayaran
                </Link>
              )}
            </h2>
            {inv.payments.length === 0 ? (
              <EmptyState
                icon="pi pi-wallet"
                title="Belum ada pembayaran"
                description={
                  payable
                    ? "Pembayaran dari penghuni akan tampil di sini. Pembayaran tunai / transfer langsung bisa dicatat lewat Catat Pembayaran."
                    : "Pembayaran untuk tagihan ini akan tampil di sini."
                }
              />
            ) : (
              <ul className="panel-list">
                {inv.payments.map((p) => (
                  <li key={p.id}>
                    <div className="flex-1 min-w-0">
                      <Link href={`/admin/pembayaran/${p.id}`} className="block font-medium text-900 no-underline">
                        {PAYMENT_METHOD[p.method]}
                      </Link>
                      <span className="block text-sm text-600">{formatDate(p.date)}</span>
                    </div>
                    <span className="font-semibold text-900 white-space-nowrap">{formatRupiah(p.amount)}</span>
                    <StatusBadge kind="payment" value={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {inv.notes && (
          <section className="col-12">
            <div className="app-card detail-card">
              <h2 className="detail-card__title">Catatan</h2>
              <p className="m-0 white-space-pre-line">{inv.notes}</p>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
