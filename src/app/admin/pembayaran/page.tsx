import { PaymentTable } from "@/components/admin/PaymentTable";
import { getPaymentRows } from "@/server/queries/payments";

export const metadata = { title: "Pembayaran" };

export default async function AdminPaymentsPage() {
  const rows = await getPaymentRows();
  return <PaymentTable rows={rows} />;
}
