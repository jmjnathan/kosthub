import { notFound, redirect } from "next/navigation";
import { PaymentConfirmForm } from "@/components/portal/PaymentConfirmForm";
import { PortalBackLink } from "@/components/portal/PortalBackLink";
import { TransferInstructions } from "@/components/portal/TransferInstructions";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/auth-guard";
import { todayIso } from "@/lib/utils/date";
import { PAYMENT_CONFIRM_DEFAULTS } from "@/lib/validations/payment";
import { getTenantInvoiceDetail } from "@/server/queries/portal";
import { getBankAccounts } from "@/server/queries/settings";

export const metadata = { title: "Bayar Tagihan" };

export default async function PayInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("TENANT");
  const { id } = await params;
  const [inv, accounts] = await Promise.all([getTenantInvoiceDetail(user.id, id), getBankAccounts()]);
  if (!inv) notFound();

  // Sudah lunas / dibatalkan / masih ada konfirmasi yang diperiksa → kembali ke detail yang menjelaskan statusnya
  const detailHref = `/portal/tagihan/${inv.id}`;
  if (!inv.payable || inv.awaitingPayment) redirect(detailHref);

  return (
    <>
      <PortalBackLink href={detailHref} label="Detail Tagihan" />
      <PageHeader title="Bayar Tagihan" subtitle={`${inv.title} · ${inv.invoiceNumber}`} />

      <div className="grid">
        <div className="col-12 lg:col-5">
          <TransferInstructions amount={inv.outstanding} accounts={accounts} />
        </div>
        <div className="col-12 lg:col-7">
          <PaymentConfirmForm
            invoiceId={inv.id}
            outstanding={inv.outstanding}
            initial={{ ...PAYMENT_CONFIRM_DEFAULTS, amount: inv.outstanding, transferDate: todayIso() }}
            backHref={detailHref}
          />
        </div>
      </div>
    </>
  );
}
