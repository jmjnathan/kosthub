/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentDetailActions } from "@/components/admin/PaymentDetailActions";
import { EmptyState } from "@/components/ui/EmptyState";
import { InfoNote } from "@/components/ui/InfoNote";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PAYMENT_METHOD } from "@/constants/status";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { getPaymentDetail } from "@/server/queries/payments";

export const metadata = { title: "Detail Pembayaran" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });
const dateTime = (iso: string) =>
  formatDate(iso, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const GATEWAY_LABEL = { MIDTRANS: "Midtrans", XENDIT: "Xendit" } as const;

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPaymentDetail(id);
  if (!p) notFound();

  const inv = p.invoice;
  const transfer = p.method === "BANK_TRANSFER";

  return (
    <>
      <PageHeader
        title={`Pembayaran ${formatRupiah(p.amount)}`}
        subtitle={`${p.tenantName} · Tagihan ${p.invoiceNumber}`}
        actions={<PaymentDetailActions payment={p} />}
      />

      {p.status === "AWAITING_VERIFICATION" && (
        <InfoNote
          icon="pi pi-hourglass"
          title="Menunggu verifikasi"
          items={[
            "Cocokkan nominal dan nama pengirim dengan mutasi rekening, lalu klik Verifikasi.",
            "Jika dana tidak ditemukan atau bukti tidak sesuai, klik Tolak dan tulis alasannya untuk penghuni.",
          ]}
          className="mb-3"
        />
      )}

      <div className="grid">
        <section className="col-12 lg:col-7">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Rincian Pembayaran
              <StatusBadge kind="payment" value={p.status} />
            </h2>
            <dl className="detail-list">
              <dt>Jumlah</dt>
              <dd className="text-xl font-semibold">{formatRupiah(p.amount)}</dd>
              <dt>Metode</dt>
              <dd>
                {PAYMENT_METHOD[p.method]}
                {p.gateway?.paymentType && (
                  <span className="block text-sm text-500 font-normal">{p.gateway.paymentType.replace(/_/g, " ")}</span>
                )}
              </dd>
              <dt>{transfer ? "Tanggal Transfer" : "Tanggal Bayar"}</dt>
              <dd>{longDate(p.date)}</dd>
              {transfer && (
                <>
                  <dt>Bank Pengirim</dt>
                  <dd>{p.senderBankName ?? <span className="text-400 font-normal">—</span>}</dd>
                  <dt>Nama Rekening</dt>
                  <dd>{p.senderAccountName ?? <span className="text-400 font-normal">—</span>}</dd>
                </>
              )}
              {p.gateway && (
                <>
                  <dt>Gateway</dt>
                  <dd>
                    {p.gateway.name ? GATEWAY_LABEL[p.gateway.name] : "—"}
                    {p.gateway.orderId && (
                      <span className="block text-sm text-500 font-normal">Order ID {p.gateway.orderId}</span>
                    )}
                    {p.gateway.transactionId && (
                      <span className="block text-sm text-500 font-normal">Transaksi {p.gateway.transactionId}</span>
                    )}
                  </dd>
                </>
              )}
              <dt>Dicatat</dt>
              <dd>
                {dateTime(p.createdAt)}
                <span className="block text-sm text-500 font-normal">
                  {p.recordedBy ? `oleh ${p.recordedBy}` : p.gateway ? "Otomatis dari payment gateway" : "Dikirim penghuni dari portal"}
                </span>
              </dd>
              {p.reviewedAt && (p.status === "VERIFIED" || p.status === "REJECTED") && (
                <>
                  <dt>{p.status === "VERIFIED" ? "Diverifikasi" : "Ditolak"}</dt>
                  <dd>
                    {dateTime(p.reviewedAt)}
                    {p.reviewedBy && <span className="block text-sm text-500 font-normal">oleh {p.reviewedBy}</span>}
                  </dd>
                </>
              )}
              {p.rejectionReason && (
                <>
                  <dt>Alasan Ditolak</dt>
                  <dd className="white-space-pre-line text-red-600">{p.rejectionReason}</dd>
                </>
              )}
            </dl>
          </div>
        </section>

        <section className="col-12 lg:col-5">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Tagihan
              <StatusBadge kind="invoice" value={inv.status} />
            </h2>
            <dl className="detail-list">
              <dt>No. Tagihan</dt>
              <dd>
                <Link href={`/admin/tagihan/${inv.id}`} className="no-underline">
                  {inv.invoiceNumber}
                </Link>
              </dd>
              <dt>Penghuni</dt>
              <dd>
                <Link href={`/admin/penghuni/${p.tenant.id}`} className="no-underline">
                  {p.tenant.name}
                </Link>
                {p.tenant.phone && <span className="block text-sm text-500 font-normal">{p.tenant.phone}</span>}
              </dd>
              {inv.contract && (
                <>
                  <dt>Kontrak</dt>
                  <dd>
                    <Link href={`/admin/kontrak/${inv.contract.id}`} className="no-underline">
                      {inv.contract.number}
                    </Link>
                    {inv.roomCode && <span className="block text-sm text-500 font-normal">Kamar {inv.roomCode}</span>}
                  </dd>
                </>
              )}
              <dt>Periode</dt>
              <dd>
                {inv.periodStart && inv.periodEnd
                  ? `${formatDate(inv.periodStart)} – ${formatDate(inv.periodEnd)}`
                  : "Tagihan lain (bukan sewa)"}
              </dd>
              <dt>Jatuh Tempo</dt>
              <dd>{longDate(inv.dueDate)}</dd>
            </dl>
            <dl className="invoice-totals mt-3">
              <dt>Total</dt>
              <dd>{formatRupiah(inv.total)}</dd>
              <dt>Sudah Dibayar</dt>
              <dd>{formatRupiah(inv.amountPaid)}</dd>
              <dt className="invoice-totals__grand">Sisa</dt>
              <dd className={`invoice-totals__grand ${inv.outstanding > 0 ? "text-red-500" : "text-green-600"}`}>
                {inv.outstanding > 0 ? formatRupiah(inv.outstanding) : "Lunas"}
              </dd>
            </dl>
          </div>
        </section>

        <section className="col-12">
          <div className="app-card detail-card">
            <h2 className="detail-card__title">Bukti Pembayaran</h2>
            {p.proofUrl ? (
              <a href={p.proofUrl} target="_blank" rel="noopener noreferrer" className="payment-proof" title="Buka ukuran penuh">
                <img src={p.proofUrl} alt={`Bukti pembayaran ${formatRupiah(p.amount)} dari ${p.tenantName}`} />
                <span className="payment-proof__hint">
                  <i className="pi pi-external-link mr-2" aria-hidden />
                  Buka ukuran penuh
                </span>
              </a>
            ) : (
              <EmptyState
                icon="pi pi-image"
                title="Tidak ada foto bukti"
                description={p.editable ? "Tambahkan foto bukti transfer atau kwitansi lewat tombol Ubah." : undefined}
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
