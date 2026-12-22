import { notFound } from "next/navigation";
import { InvoiceForm } from "@/components/admin/InvoiceForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getInvoiceForEdit, getInvoiceLeaseOptions } from "@/server/queries/invoices";

export const metadata = { title: "Ubah Tagihan" };

type Props = {
  params: Promise<{ id: string }>;
  /** ?kembali=detail → setelah simpan/batal kembali ke halaman detail, bukan daftar */
  searchParams: Promise<{ kembali?: string }>;
};

export default async function EditInvoicePage({ params, searchParams }: Props) {
  const [{ id }, { kembali }] = await Promise.all([params, searchParams]);
  // Tagihan yang sudah ada pembayaran / sudah lunas / dibatalkan tidak bisa diubah → 404
  const [invoice, leases] = await Promise.all([getInvoiceForEdit(id), getInvoiceLeaseOptions()]);
  if (!invoice) notFound();

  return (
    <>
      <PageHeader
        title={`Ubah Tagihan ${invoice.invoiceNumber}`}
        subtitle={
          invoice.leaseLocked
            ? "Tagihan sudah terbit: kontrak tidak bisa diganti, rincian dan tanggal masih bisa diubah selama belum dibayar."
            : "Masih draf: belum terlihat oleh penghuni."
        }
      />
      <InvoiceForm
        invoiceId={invoice.id}
        initial={invoice.values}
        issued={invoice.leaseLocked}
        leases={leases}
        backHref={kembali === "detail" ? `/admin/tagihan/${invoice.id}` : undefined}
      />
    </>
  );
}
