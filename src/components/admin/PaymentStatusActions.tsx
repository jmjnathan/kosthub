"use client";

/**
 * Aksi pembayaran yang dipakai di tabel Pembayaran dan halaman detail:
 *  - Verifikasi : dialog berisi jumlah yang benar-benar diterima (bawaan: jumlah yang dilaporkan)
 *  - Tolak      : dialog berisi alasan, tampil ke penghuni
 *  - Hapus      : dipakai halaman detail; tabel memakai Hapus bawaan ResourceTable
 *
 * const paymentActions = usePaymentActions();
 * paymentActions.verify(payment); paymentActions.reject(payment);
 * return <>{...}{paymentActions.dialog}</>;
 */

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  rejectPaymentSchema,
  verifyPaymentSchema,
  type RejectPaymentValues,
  type VerifyPaymentValues,
} from "@/lib/validations/payment";
import { deletePaymentAction, rejectPaymentAction, verifyPaymentAction } from "@/server/actions/payments";
import type { PaymentActionTarget } from "@/server/queries/payments";
import type { FieldErrors } from "@/types/action";

type DialogState = { kind: "verify" | "reject"; payment: PaymentActionTarget } | null;

const paymentLabel = (p: PaymentActionTarget) => `${formatRupiah(p.amount)} · ${p.tenantName} · ${p.invoiceNumber}`;

export function usePaymentActions() {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [open, setOpen] = useState<DialogState>(null);
  const [pending, startTransition] = useTransition();

  /** Hapus lalu pindah ke `redirectTo` (halaman detail tidak ada lagi setelah dihapus) */
  async function remove(payment: PaymentActionTarget, redirectTo: string) {
    const ok = await confirm({
      header: "Konfirmasi Hapus",
      message: deleteMessage(payment),
      acceptLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await deletePaymentAction(payment.id);
      if (result.ok) {
        toast.success("Pembayaran dihapus.");
        router.push(redirectTo);
      } else {
        toast.error(result.error);
      }
    });
  }

  const close = () => setOpen(null);
  const dialog =
    open?.kind === "verify" ? (
      <VerifyPaymentDialog key={open.payment.id} payment={open.payment} onClose={close} />
    ) : open?.kind === "reject" ? (
      <RejectPaymentDialog key={open.payment.id} payment={open.payment} onClose={close} />
    ) : null;

  return {
    verify: (payment: PaymentActionTarget) => setOpen({ kind: "verify", payment }),
    reject: (payment: PaymentActionTarget) => setOpen({ kind: "reject", payment }),
    remove,
    dialog,
    pending,
  };
}

/** Pesan konfirmasi hapus: pembayaran terverifikasi mengembalikan sisa tagihan */
export function deleteMessage(p: PaymentActionTarget): string {
  return p.status === "VERIFIED"
    ? `Hapus pembayaran ${formatRupiah(p.amount)} dari ${p.tenantName}? Sisa tagihan ${p.invoiceNumber} bertambah lagi sebesar nominal ini.`
    : `Hapus pembayaran ${formatRupiah(p.amount)} dari ${p.tenantName} yang sudah ditolak?`;
}

// ----------------------------------------------------------------------------
//  Dialog Verifikasi
// ----------------------------------------------------------------------------

function VerifyPaymentDialog({ payment, onClose }: { payment: PaymentActionTarget; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<VerifyPaymentValues>({ amount: payment.amount });
  const [errors, setErrors] = useState<FieldErrors<VerifyPaymentValues>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const over = values.amount !== null && values.amount > payment.invoiceOutstanding;

  function submit() {
    setFormError(undefined);
    const parsed = verifyPaymentSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }

    startTransition(async () => {
      const result = await verifyPaymentAction(payment.id, values);
      if (result.ok) {
        const paidOff = parsed.data.amount >= payment.invoiceOutstanding;
        toast.success(
          `Pembayaran ${formatRupiah(parsed.data.amount)} diverifikasi.${paidOff ? ` Tagihan ${payment.invoiceNumber} lunas.` : ""}`,
        );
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
      <Button type="button" label="Verifikasi" icon="pi pi-check" severity="success" onClick={submit} loading={pending} />
    </div>
  );

  return (
    <Dialog
      visible
      onHide={() => !pending && onClose()}
      header="Verifikasi Pembayaran"
      footer={footer}
      style={{ width: "32rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      <div className="flex flex-column gap-3">
        <p className="m-0 text-600">{paymentLabel(payment)}</p>
        {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
        <div className="grid">
          <FormField
            label="Jumlah Diterima"
            htmlFor="verifyAmount"
            required
            error={errors.amount ?? (over ? `Melebihi sisa tagihan (${formatRupiah(payment.invoiceOutstanding)}).` : undefined)}
            hint={`Sesuaikan dengan nominal yang masuk di mutasi rekening. Sisa tagihan ${formatRupiah(payment.invoiceOutstanding)}.`}
            className="col-12"
          >
            <InputNumber
              inputId="verifyAmount"
              value={values.amount}
              onValueChange={(e) => {
                setValues({ amount: e.value ?? null });
                setErrors({});
              }}
              mode="currency"
              currency="IDR"
              locale="id-ID"
              maxFractionDigits={0}
              min={0}
              invalid={!!errors.amount || over}
              className="w-full"
              autoFocus
            />
          </FormField>
        </div>
        <small className="text-500">
          Setelah diverifikasi, sisa tagihan langsung berkurang. Tagihan otomatis Lunas jika sisanya Rp 0.
        </small>
      </div>
    </Dialog>
  );
}

// ----------------------------------------------------------------------------
//  Dialog Tolak
// ----------------------------------------------------------------------------

function RejectPaymentDialog({ payment, onClose }: { payment: PaymentActionTarget; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<RejectPaymentValues>({ reason: "" });
  const [errors, setErrors] = useState<FieldErrors<RejectPaymentValues>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit() {
    setFormError(undefined);
    const parsed = rejectPaymentSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }

    startTransition(async () => {
      const result = await rejectPaymentAction(payment.id, values);
      if (result.ok) {
        toast.success(`Pembayaran ${formatRupiah(payment.amount)} dari ${payment.tenantName} ditolak.`);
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
      <Button type="button" label="Tolak Pembayaran" icon="pi pi-times" severity="danger" onClick={submit} loading={pending} />
    </div>
  );

  return (
    <Dialog
      visible
      onHide={() => !pending && onClose()}
      header="Tolak Pembayaran"
      footer={footer}
      style={{ width: "32rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      <div className="flex flex-column gap-3">
        <p className="m-0 text-600">{paymentLabel(payment)}</p>
        {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
        <div className="grid">
          <FormField label="Alasan" htmlFor="rejectReason" required error={errors.reason} className="col-12">
            <InputTextarea
              id="rejectReason"
              value={values.reason}
              onChange={(e) => {
                setValues({ reason: e.target.value });
                setErrors({});
              }}
              rows={3}
              autoResize
              maxLength={300}
              placeholder="Mis. dana belum masuk ke rekening, bukti transfer tidak terbaca"
              invalid={!!errors.reason}
              autoFocus
            />
          </FormField>
        </div>
        <small className="text-500">
          Alasan ini terlihat oleh penghuni. Tagihan tetap belum lunas dan penghuni bisa mengirim pembayaran baru.
        </small>
      </div>
    </Dialog>
  );
}
