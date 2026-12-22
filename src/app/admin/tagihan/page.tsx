import { InvoiceTable } from "@/components/admin/InvoiceTable";
import { todayIso } from "@/lib/utils/date";
import { getInvoiceRows } from "@/server/queries/invoices";

export const metadata = { title: "Tagihan" };

export default async function AdminInvoicesPage() {
  const rows = await getInvoiceRows();
  return <InvoiceTable rows={rows} today={todayIso()} />;
}
