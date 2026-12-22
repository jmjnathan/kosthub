/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelConfirmationButton } from "@/components/portal/CancelConfirmationButton";
import { PortalBackLink } from "@/components/portal/PortalBackLink";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { INVOICE_ITEM_TYPE, PAYMENT_METHOD } from "@/constants/status";
import { requireRole } from "@/lib/auth-guard";
import { dueInDaysText, dueInDaysTone } from "@/lib/utils/billing";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getTenantInvoiceDetail, type TenantInvoiceDetail, type TenantPayment } from "@/server/queries/portal";

export const metadata = { title: "Detail Tagihan" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });

/** Kartu utama: berapa yang harus dibayar, kapan, dan tombol Bayar (atau status konfirmasi yang sedang diperiksa) */
function PayCard({ inv }: { inv: TenantInvoiceDetail }) {
  if (inv.status === "PAID") {
    return (
      <div className="app-card detail-card">
        <span className="block text-700 mb-1">Total Tagihan</span>
        <span className="block text-3xl font-bold text-900 mb-2">{formatRupiah(inv.total)}</span>
        <span className="flex align-items-center gap-2 text-green-700 font-medium">
          <i className="pi pi-check-circle" aria-hidden />
          Lunas{inv.paidAt ? ` pada ${longDate(inv.paidAt)}` : ""}
        </span>
      </div>
    );
  }
  if (inv.status === "VOID") {
    return (
      <div className="app-card detail-card">
        <span className="block text-700 mb-1">Total Tagihan</span>
        <span className="block text-3xl font-bold text-500 mb-2 line-through">{formatRupiah(inv.total)}</span>
        <span className="block text-600">Tagihan ini dibatalkan pengelola, jadi tidak perlu dibayar.</span>
      </div>
    );
  }

  const waiting = inv.awaitingPayment;
  return (
    <div className="app-card app-card--highlight detail-card">
      <span className="block text-700 mb-1">{inv.amountPaid > 0 ? "Sisa Tagihan" : "Total Tagihan"}</span>
      <span className="block text-3xl font-bold text-900 mb-1">{formatRupiah(inv.outstanding)}</span>
      {inv.amountPaid > 0 && (
        <span className="block text-600 text-sm mb-1">
          Sudah dibayar {formatRupiah(inv.amountPaid)} dari {formatRupiah(inv.total)}
        </span>
      )}
      <span className="block text-600 mb-3">
        Batas tanggal {longDate(inv.dueDate)}
        {inv.dueInDays !== null && (
          <span className={`font-medium ${dueInDaysTone(inv.dueInDays)}`}> · {dueInDaysText(inv.dueInDays)}</span>
        )}
      </span>

      {waiting ? (
        <div className="pay-waiting">
          <i className="pi pi-clock" aria-hidden />
          <div className="min-w-0 flex-1">
            <span className="block font-medium text-900">Pembayaran sedang diperiksa</span>
            <span className="block text-sm text-700">
              Konfirmasi {formatRupiah(waiting.amount)} (transfer {formatDate(waiting.date)}) menunggu verifikasi admin.
              Status tagihan berubah setelah dana dicek masuk.
            </span>
            {waiting.cancellable && (
              <div className="mt-2 -ml-2">
                <CancelConfirmationButton paymentId={waiting.id} amount={waiting.amount} />
              </div>
            )}
          </div>
        </div>
      ) : (
        <Link
          href={`/portal/tagihan/${inv.id}/bayar`}
          className="p-button p-component w-full justify-content-center no-underline"
        >
          Bayar Tagihan
        </Link>
      )}
    </div>
  );
}

/** Satu pembayaran di riwayat: nominal, metode, status, alasan ditolak, foto bukti */
function PaymentItem({ p }: { p: TenantPayment }) {
  return (
    <li className="flex-column align-items-stretch gap-2">
      <div className="flex align-items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="block font-semibold text-900">{formatRupiah(p.amount)}</span>
          <span className="block text-sm text-600">
            {PAYMENT_METHOD[p.method]} · {formatDate(p.date)}
            {p.senderBankName && ` · ${p.senderBankName}`}
          </span>
        </div>
        <StatusBadge kind="payment" value={p.status} />
      </div>
      {p.status === "REJECTED" && p.rejectionReason && (
        <div className="pay-rejected">
          <span className="font-medium">Alasan ditolak:</span> {p.rejectionReason}
        </div>
      )}
      {p.proofUrl && (
        <a href={p.proofUrl} target="_blank" rel="noopener noreferrer" className="pay-proof-link">
          <img src={p.proofUrl} alt={`Bukti transfer ${formatRupiah(p.amount)}`} />
          <span>
            <i className="pi pi-image mr-1" aria-hidden />
            Lihat bukti
          </span>
        </a>
      )}
    </li>
  );
}

export default async function TenantInvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("TENANT");
  const { id } = await params;
  const inv = await getTenantInvoiceDetail(user.id, id);
  if (!inv) notFound();

  const rejectedLast = inv.payments[0]?.status === "REJECTED" && inv.payable && !inv.awaitingPayment;

  return (
    <>
      <PortalBackLink href="/portal/tagihan" label="Tagihan Saya" />
      <PageHeader title={inv.title} subtitle={`${inv.invoiceNumber}${inv.roomCode ? ` · Kamar ${inv.roomCode}` : ""}`} />

      {rejectedLast && (
        <div className="pay-rejected mb-3">
          <i className="pi pi-exclamation-circle mr-2" aria-hidden />
          Konfirmasi pembayaran terakhir ditolak admin. Periksa alasannya di Riwayat Pembayaran, lalu kirim ulang lewat
          Bayar Tagihan.
        </div>
      )}

      <div className="grid">
        <div className="col-12 lg:col-7 flex flex-column gap-3">
          <PayCard inv={inv} />

          <section className="app-card detail-card">
            <h2 className="detail-card__title">
              Rincian Tagihan
              <StatusBadge kind="invoice" value={inv.status} />
            </h2>
            <ul className="tenant-lines">
              {inv.items.map((item) => (
                <li key={item.id}>
                  <div className="min-w-0 flex-1">
                    <span className="block font-medium text-900">{item.description}</span>
                    <span className="block text-sm text-500">
                      {INVOICE_ITEM_TYPE[item.type]}
                      {item.quantity > 1 && ` · ${item.quantity} × ${formatRupiah(item.unitPrice)}`}
                    </span>
                  </div>
                  <span className={`font-medium white-space-nowrap ${item.amount < 0 ? "text-green-600" : "text-900"}`}>
                    {formatRupiah(item.amount)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="invoice-totals">
              {(inv.lateFee > 0 || inv.discount > 0) && (
                <>
                  <dt>Subtotal</dt>
                  <dd>{formatRupiah(inv.subtotal)}</dd>
                </>
              )}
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
          </section>

          {inv.notes && (
            <section className="app-card detail-card">
              <h2 className="detail-card__title">Catatan dari Pengelola</h2>
              <p className="m-0 white-space-pre-line line-height-3">{inv.notes}</p>
            </section>
          )}
        </div>

        <div className="col-12 lg:col-5 flex flex-column gap-3">
          <section className="app-card detail-card">
            <h2 className="detail-card__title">Informasi</h2>
            <dl className="detail-list">
              <dt>No. Tagihan</dt>
              <dd>{inv.invoiceNumber}</dd>
              {inv.roomCode && (
                <>
                  <dt>Kamar</dt>
                  <dd>
                    {inv.roomCode}
                    {inv.roomTypeName && <span className="text-500 font-normal"> · {inv.roomTypeName}</span>}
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
              <dd>{longDate(inv.dueDate)}</dd>
            </dl>
          </section>

          <section className="app-card detail-card">
            <h2 className="detail-card__title">Riwayat Pembayaran</h2>
            {inv.payments.length === 0 ? (
              <EmptyState
                icon="pi pi-wallet"
                title="Belum ada pembayaran"
                description={inv.payable ? "Setelah transfer, kirim buktinya lewat tombol Bayar Tagihan." : undefined}
              />
            ) : (
              <ul className="panel-list">
                {inv.payments.map((p) => (
                  <PaymentItem key={p.id} p={p} />
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
