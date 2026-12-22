"use client";

import Link from "next/link";
import { Button } from "primereact/button";
import { useInvoiceActions } from "@/components/admin/InvoiceStatusActions";
import type { InvoiceActionTarget } from "@/server/queries/invoices";

/**
 * Tombol di kanan judul halaman Detail Tagihan (maks. 3):
 * draf → Ubah · Hapus · Terbitkan; terbit & belum dibayar → Ubah · Batalkan; dibatalkan → Hapus
 */
export function InvoiceDetailActions({ invoice }: { invoice: InvoiceActionTarget }) {
  const actions = useInvoiceActions();
  if (!invoice.editable && !invoice.deletable && !invoice.voidable && !invoice.publishable) return null;

  return (
    <>
      {invoice.editable && (
        <Link
          href={`/admin/tagihan/${invoice.id}/edit?kembali=detail`}
          className="p-button p-component p-button-secondary p-button-outlined no-underline"
        >
          <i className="pi pi-pencil mr-2" aria-hidden />
          Ubah
        </Link>
      )}
      {invoice.deletable && (
        <Button
          type="button"
          label="Hapus"
          icon="pi pi-trash"
          severity="danger"
          outlined
          onClick={() => actions.remove(invoice, "/admin/tagihan")}
          disabled={actions.pending}
        />
      )}
      {invoice.voidable && (
        <Button
          type="button"
          label="Batalkan"
          icon="pi pi-times-circle"
          severity="danger"
          outlined
          onClick={() => actions.voidInvoice(invoice)}
          disabled={actions.pending}
        />
      )}
      {invoice.publishable && (
        <Button
          type="button"
          label="Terbitkan"
          icon="pi pi-send"
          onClick={() => actions.publish(invoice)}
          loading={actions.pending}
        />
      )}
      {actions.dialog}
    </>
  );
}
