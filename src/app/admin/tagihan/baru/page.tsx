import { InvoiceForm } from "@/components/admin/InvoiceForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { addDaysIso, todayIso } from "@/lib/utils/date";
import {
  INVOICE_FORM_DEFAULTS,
  emptyInvoiceItem,
  rentPrefill,
  type InvoiceFormValues,
} from "@/lib/validations/invoice";
import { getInvoiceLeaseOptions } from "@/server/queries/invoices";

export const metadata = { title: "Buat Tagihan" };

/** Jatuh tempo bawaan tagihan non-sewa: seminggu setelah terbit */
const DEFAULT_DUE_DAYS = 7;

type Props = {
  /** ?kontrak=<id> → kontrak langsung terpilih + sewa periode berikutnya terisi (dari halaman detail kontrak) */
  searchParams: Promise<{ kontrak?: string }>;
};

export default async function NewInvoicePage({ searchParams }: Props) {
  const { kontrak } = await searchParams;
  const leases = await getInvoiceLeaseOptions();
  const lease = leases.find((l) => l.id === kontrak);
  const today = todayIso();

  let initial: InvoiceFormValues = {
    ...INVOICE_FORM_DEFAULTS,
    issueDate: today,
    dueDate: addDaysIso(today, DEFAULT_DUE_DAYS),
    items: [emptyInvoiceItem("RENT")],
  };
  if (lease) {
    initial.leaseId = lease.id;
    if (lease.nextPeriod) {
      const { item, ...dates } = rentPrefill(lease, lease.nextPeriod, today);
      initial = { ...initial, ...dates, items: [item] };
    }
  }

  return (
    <>
      <PageHeader
        title="Buat Tagihan"
        subtitle="Untuk tagihan sewa semua kamar sekaligus, pakai tombol Tagihan Bulanan di halaman Tagihan."
      />
      <InvoiceForm initial={initial} leases={leases} backHref={lease ? `/admin/kontrak/${lease.id}` : undefined} />
    </>
  );
}
