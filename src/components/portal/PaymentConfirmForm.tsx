"use client";

import { useMemo, useState } from "react";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { PhotoUploader, buildPhotoForm, type PhotoItem } from "@/components/ui/PhotoUploader";
import { useResourceForm } from "@/composables/useResourceForm";
import { todayIso } from "@/lib/utils/date";
import { formatRupiah } from "@/lib/utils/format";
import {
  PAYMENT_PROOF_LIMITS,
  PROOF_REQUIRED_MESSAGE,
  paymentConfirmSchema,
  type PaymentConfirmFields,
  type PaymentConfirmValues,
} from "@/lib/validations/payment";
import { confirmPaymentAction } from "@/server/actions/portal-payments";
import type { FormResult } from "@/types/action";

const HALF = "col-12 md:col-6";

type PaymentConfirmFormProps = {
  invoiceId: string;
  /** Sisa tagihan: batas atas jumlah transfer */
  outstanding: number;
  initial: PaymentConfirmValues;
  /** Halaman detail tagihan (tujuan setelah kirim / Batal) */
  backHref: string;
};

/**
 * Form penghuni setelah transfer: nominal, tanggal, rekening pengirim, dan foto bukti (wajib).
 * Hasilnya pembayaran Menunggu Verifikasi yang diperiksa admin di menu Pembayaran.
 */
export function PaymentConfirmForm({ invoiceId, outstanding, initial, backHref }: PaymentConfirmFormProps) {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);

  // Foto bukti disimpan di luar nilai form, jadi wajibnya dicek bersama isian lain di sini
  const schema = useMemo(
    () =>
      paymentConfirmSchema.superRefine((_, ctx) => {
        if (photos.length === 0) ctx.addIssue({ code: "custom", path: ["proof"], message: PROOF_REQUIRED_MESSAGE });
      }),
    [photos.length],
  );

  const form = useResourceForm({
    initial,
    schema,
    submit: (values): Promise<FormResult<PaymentConfirmFields>> => {
      // Cek sisa tagihan di browser dulu; server tetap mengecek ulang dengan data terbaru
      if (values.amount !== null && values.amount > outstanding) {
        return Promise.resolve({
          ok: false,
          fieldErrors: { amount: `Melebihi sisa tagihan (${formatRupiah(outstanding)}).` },
        });
      }
      return confirmPaymentAction(invoiceId, values, buildPhotoForm(photos));
    },
    successMessage: (data) => `Konfirmasi pembayaran ${formatRupiah(data.amount)} terkirim. Admin akan memeriksanya.`,
    redirectTo: backHref,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card h-full">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection
        title="Kirim Bukti Transfer"
        description="Isi sesuai transfer yang sudah dilakukan. Admin mencocokkannya dengan mutasi rekening kos."
      >
        <FormField
          label="Jumlah Transfer"
          htmlFor="amount"
          required
          error={errors.amount}
          hint={`Sisa tagihan ${formatRupiah(outstanding)}. Boleh lebih kecil jika membayar sebagian.`}
          className={HALF}
        >
          <InputNumber
            inputId="amount"
            value={values.amount}
            onValueChange={(e) => set("amount", e.value ?? null)}
            mode="currency"
            currency="IDR"
            locale="id-ID"
            maxFractionDigits={0}
            min={0}
            invalid={!!errors.amount}
          />
        </FormField>
        <FormField label="Tanggal Transfer" htmlFor="transferDate" required error={errors.transferDate} className={HALF}>
          <DateInput
            inputId="transferDate"
            value={values.transferDate}
            onChange={(v) => set("transferDate", v)}
            maxDate={todayIso()}
            invalid={!!errors.transferDate}
          />
        </FormField>
        <FormField label="Bank / E-wallet Pengirim" htmlFor="senderBankName" required error={errors.senderBankName} className={HALF}>
          <InputText
            id="senderBankName"
            value={values.senderBankName}
            onChange={(e) => set("senderBankName", e.target.value)}
            maxLength={100}
            placeholder="Mis. BCA, Mandiri, DANA"
            invalid={!!errors.senderBankName}
          />
        </FormField>
        <FormField
          label="Nama Pemilik Rekening"
          htmlFor="senderAccountName"
          required
          error={errors.senderAccountName}
          hint="Nama yang tertera di rekening pengirim."
          className={HALF}
        >
          <InputText
            id="senderAccountName"
            value={values.senderAccountName}
            onChange={(e) => set("senderAccountName", e.target.value)}
            maxLength={100}
            invalid={!!errors.senderAccountName}
          />
        </FormField>
        <FormField
          label="Foto Bukti Transfer"
          htmlFor="proof"
          required
          error={errors.proof}
          hint="Tangkapan layar atau foto struk yang memperlihatkan nominal, tanggal, dan rekening tujuan."
          className="col-12"
        >
          <PhotoUploader
            id="proof"
            value={photos}
            onChange={(items) => {
              setPhotos(items);
              form.setFieldError("proof", undefined);
            }}
            onReject={(message) => form.setFieldError("proof", message)}
            limits={PAYMENT_PROOF_LIMITS}
            invalid={!!errors.proof}
            disabled={form.pending}
          />
        </FormField>
      </FormSection>

      <FormActions cancelHref={backHref} pending={form.pending} submitLabel="Kirim Konfirmasi" submitIcon="pi pi-send" />
    </form>
  );
}
