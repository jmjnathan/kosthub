"use client";

/**
 * Aksi tagihan yang dipakai di tabel Tagihan dan halaman detail:
 *  - Terbitkan : draf → Belum Bayar (konfirmasi singkat)
 *  - Batalkan  : dialog berisi alasan; tagihan tetap tersimpan sebagai Dibatalkan
 *  - Hapus     : draf / tagihan dibatalkan (dipakai halaman detail; tabel memakai Hapus bawaan ResourceTable)
 *
 * const invoiceActions = useInvoiceActions();
 * invoiceActions.publish(invoice); invoiceActions.voidInvoice(invoice);
 * return <>{...}{invoiceActions.dialog}</>;
 */

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { voidInvoiceSchema, type VoidInvoiceValues } from "@/lib/validations/invoice";
import { deleteInvoiceAction, publishInvoiceAction, voidInvoiceAction } from "@/server/actions/invoices";
import type { InvoiceActionTarget } from "@/server/queries/invoices";
import type { FieldErrors } from "@/types/action";

export function useInvoiceActions() {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [voidTarget, setVoidTarget] = useState<InvoiceActionTarget | null>(null);
  const [pending, startTransition] = useTransition();

  async function publish(invoice: InvoiceActionTarget) {
    const ok = await confirm({
      header: "Terbitkan Tagihan",
      message: `Terbitkan tagihan ${invoice.invoiceNumber} (${formatRupiah(invoice.total)})? ${invoice.tenantName} langsung bisa melihatnya di portal penghuni.`,
      acceptLabel: "Terbitkan",
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await publishInvoiceAction(invoice.id);
      if (result.ok) {
        toast.success(`Tagihan ${invoice.invoiceNumber} diterbitkan.`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  /** Hapus lalu pindah ke `redirectTo` (halaman detail tidak ada lagi setelah dihapus) */
  async function remove(invoice: InvoiceActionTarget, redirectTo: string) {
    const ok = await confirm({
      header: "Konfirmasi Hapus",
      message:
        invoice.status === "DRAFT"
          ? `Hapus draf tagihan ${invoice.invoiceNumber}?`
          : `Hapus tagihan ${invoice.invoiceNumber} yang sudah dibatalkan? Riwayatnya hilang permanen.`,
      acceptLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await deleteInvoiceAction(invoice.id);
      if (result.ok) {
        toast.success(`Tagihan ${invoice.invoiceNumber} dihapus.`);
        router.push(redirectTo);
      } else {
        toast.error(result.error);
      }
    });
  }

  const dialog = (
    <VoidInvoiceDialog key={voidTarget?.id ?? "closed"} invoice={voidTarget} onClose={() => setVoidTarget(null)} />
  );

  return { publish, voidInvoice: setVoidTarget, remove, dialog, pending };
}

// ----------------------------------------------------------------------------
//  Dialog Batalkan Tagihan
// ----------------------------------------------------------------------------

function VoidInvoiceDialog({ invoice, onClose }: { invoice: InvoiceActionTarget | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<VoidInvoiceValues>({ reason: "" });
  const [errors, setErrors] = useState<FieldErrors<VoidInvoiceValues>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!invoice) return;
    setFormError(undefined);
    const parsed = voidInvoiceSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }

    startTransition(async () => {
      const result = await voidInvoiceAction(invoice.id, values);
      if (result.ok) {
        toast.success(`Tagihan ${invoice.invoiceNumber} dibatalkan.`);
        onClose();
        router.refresh();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  const footer = (
    <div className="flex justify-content-end gap-2">
      <Button type="button" label="Batal" severity="secondary" outlined onClick={onClose} disabled={pending} />
      <Button type="button" label="Batalkan Tagihan" icon="pi pi-check" severity="danger" onClick={submit} loading={pending} />
    </div>
  );

  return (
    <Dialog
      visible={!!invoice}
      onHide={() => !pending && onClose()}
      header={invoice ? `Batalkan Tagihan ${invoice.invoiceNumber}` : "Batalkan Tagihan"}
      footer={footer}
      style={{ width: "32rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      {invoice && (
        <div className="flex flex-column gap-3">
          <p className="m-0 text-600">
            {invoice.tenantName} · {formatRupiah(invoice.total)}
          </p>
          {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
          <div className="grid">
            <FormField label="Alasan" htmlFor="voidReason" required error={errors.reason} className="col-12">
              <InputTextarea
                id="voidReason"
                value={values.reason}
                onChange={(e) => {
                  setValues({ reason: e.target.value });
                  setErrors({});
                }}
                rows={3}
                autoResize
                maxLength={300}
                placeholder="Mis. salah nominal, penghuni sudah keluar"
                invalid={!!errors.reason}
                autoFocus
              />
            </FormField>
          </div>
          <small className="text-500">
            Tagihan tetap tersimpan dengan status Dibatalkan dan tidak perlu dibayar penghuni. Untuk menagih ulang periode
            yang sama, hapus tagihan yang dibatalkan lalu buat tagihan baru.
          </small>
        </div>
      )}
    </Dialog>
  );
}
