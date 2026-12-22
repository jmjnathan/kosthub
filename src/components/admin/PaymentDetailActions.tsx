"use client";

import Link from "next/link";
import { Button } from "primereact/button";
import { usePaymentActions } from "@/components/admin/PaymentStatusActions";
import type { PaymentActionTarget } from "@/server/queries/payments";

/**
 * Tombol di kanan judul halaman Detail Pembayaran (maks. 3):
 * menunggu verifikasi → Ubah · Tolak · Verifikasi; terverifikasi → Ubah · Hapus; ditolak → Hapus
 */
export function PaymentDetailActions({ payment }: { payment: PaymentActionTarget }) {
  const actions = usePaymentActions();
  if (!payment.editable && !payment.deletable && !payment.verifiable && !payment.rejectable) return null;

  return (
    <>
      {payment.editable && (
        <Link
          href={`/admin/pembayaran/${payment.id}/edit?kembali=detail`}
          className="p-button p-component p-button-secondary p-button-outlined no-underline"
        >
          <i className="pi pi-pencil mr-2" aria-hidden />
          Ubah
        </Link>
      )}
      {payment.deletable && (
        <Button
          type="button"
          label="Hapus"
          icon="pi pi-trash"
          severity="danger"
          outlined
          onClick={() => actions.remove(payment, "/admin/pembayaran")}
          disabled={actions.pending}
        />
      )}
      {payment.rejectable && (
        <Button
          type="button"
          label="Tolak"
          icon="pi pi-times-circle"
          severity="danger"
          outlined
          onClick={() => actions.reject(payment)}
          disabled={actions.pending}
        />
      )}
      {payment.verifiable && (
        <Button
          type="button"
          label="Verifikasi"
          icon="pi pi-check-circle"
          severity="success"
          onClick={() => actions.verify(payment)}
          loading={actions.pending}
        />
      )}
      {actions.dialog}
    </>
  );
}
