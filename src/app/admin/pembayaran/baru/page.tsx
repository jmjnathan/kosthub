import { PaymentForm } from "@/components/admin/PaymentForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { todayIso } from "@/lib/utils/date";
import { PAYMENT_FORM_DEFAULTS, type PaymentFormValues } from "@/lib/validations/payment";
import { getPayableInvoiceOptions } from "@/server/queries/payments";

export const metadata = { title: "Catat Pembayaran" };

type Props = {
  /** ?tagihan=<id> → tagihan langsung terpilih + jumlah terisi sisa tagihan (dari halaman detail tagihan) */
  searchParams: Promise<{ tagihan?: string }>;
};

export default async function NewPaymentPage({ searchParams }: Props) {
  const { tagihan } = await searchParams;
  const invoices = await getPayableInvoiceOptions();
  const invoice = invoices.find((i) => i.id === tagihan);

  const initial: PaymentFormValues = {
    ...PAYMENT_FORM_DEFAULTS,
    paidDate: todayIso(),
    ...(invoice && { invoiceId: invoice.id, amount: invoice.outstanding }),
  };

  return (
    <>
      <PageHeader
        title="Catat Pembayaran"
        subtitle="Untuk pembayaran tunai atau transfer yang diterima langsung oleh pengelola."
      />
      <PaymentForm
        initial={initial}
        invoices={invoices}
        backHref={invoice ? `/admin/tagihan/${invoice.id}` : undefined}
      />
    </>
  );
}
