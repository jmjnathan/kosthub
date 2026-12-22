import { notFound } from "next/navigation";
import { PaymentForm } from "@/components/admin/PaymentForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatRupiah } from "@/lib/utils/format";
import { getPaymentForEdit } from "@/server/queries/payments";

export const metadata = { title: "Ubah Pembayaran" };

type Props = {
  params: Promise<{ id: string }>;
  /** ?kembali=detail → setelah simpan/batal kembali ke halaman detail, bukan daftar */
  searchParams: Promise<{ kembali?: string }>;
};

export default async function EditPaymentPage({ params, searchParams }: Props) {
  const [{ id }, { kembali }] = await Promise.all([params, searchParams]);
  // Pembayaran yang ditolak / dari payment gateway tidak bisa diubah → 404
  const payment = await getPaymentForEdit(id);
  if (!payment) notFound();

  return (
    <>
      <PageHeader
        title="Ubah Pembayaran"
        subtitle={`${formatRupiah(payment.values.amount ?? 0)} · ${payment.invoice.tenantName} · Tagihan ${payment.invoice.invoiceNumber}`}
      />
      <PaymentForm
        paymentId={payment.id}
        initial={payment.values}
        awaiting={payment.status === "AWAITING_VERIFICATION"}
        invoices={[payment.invoice]}
        proof={payment.proof}
        backHref={kembali === "detail" ? `/admin/pembayaran/${payment.id}` : undefined}
      />
    </>
  );
}
