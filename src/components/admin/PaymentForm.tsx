"use client";

import { useRef, useState } from "react";
import { Dropdown } from "primereact/dropdown";
import { InputNumber, type InputNumberProps } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { PhotoUploader, buildPhotoForm, type PhotoItem } from "@/components/ui/PhotoUploader";
import { useResourceForm } from "@/composables/useResourceForm";
import { INVOICE_STATUS, PAYMENT_METHOD } from "@/constants/status";
import { todayIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import {
  MANUAL_PAYMENT_METHODS,
  PAYMENT_PROOF_LIMITS,
  paymentSchema,
  type PaymentFormFields,
  type PaymentFormValues,
} from "@/lib/validations/payment";
import { createPaymentAction, updatePaymentAction } from "@/server/actions/payments";
import type { PaymentInvoiceOption } from "@/server/queries/payments";
import type { FormResult } from "@/types/action";

const LIST_HREF = "/admin/pembayaran";
const HALF = "col-12 md:col-6";
const METHOD_OPTIONS = MANUAL_PAYMENT_METHODS.map((value) => ({ value, label: PAYMENT_METHOD[value] }));

const rupiah: Partial<InputNumberProps> = {
  mode: "currency",
  currency: "IDR",
  locale: "id-ID",
  maxFractionDigits: 0,
  min: 0,
};

type PaymentFormProps = {
  /** Diisi saat mode Ubah */
  paymentId?: string;
  initial: PaymentFormValues;
  /** Mode Ubah: status pembayaran saat ini (Menunggu Verifikasi tidak berubah lewat form) */
  awaiting?: boolean;
  invoices: PaymentInvoiceOption[];
  /** Foto bukti yang sudah tersimpan (mode Ubah) */
  proof?: { url: string } | null;
  /** Halaman tujuan setelah simpan / Batal; default daftar pembayaran */
  backHref?: string;
};

export function PaymentForm({ paymentId, initial, awaiting = false, invoices, proof, backHref = LIST_HREF }: PaymentFormProps) {
  const isEdit = Boolean(paymentId);
  const [photos, setPhotos] = useState<PhotoItem[]>(
    proof && paymentId ? [{ key: "proof", id: paymentId, url: proof.url }] : [],
  );

  const invoiceOf = (id: string) => invoices.find((i) => i.id === id);

  const form = useResourceForm({
    initial,
    schema: paymentSchema,
    submit: (values): Promise<FormResult<PaymentFormFields>> => {
      // Cek sisa tagihan di browser dulu; server tetap mengecek ulang dengan data terbaru
      const inv = invoiceOf(values.invoiceId);
      if (inv && values.amount !== null && values.amount > inv.outstanding) {
        return Promise.resolve({
          ok: false,
          fieldErrors: { amount: `Melebihi sisa tagihan (${formatRupiah(inv.outstanding)}).` },
        });
      }
      const proofForm = buildPhotoForm(photos);
      return paymentId ? updatePaymentAction(paymentId, values, proofForm) : createPaymentAction(values, proofForm);
    },
    successMessage: (data) =>
      isEdit
        ? "Pembayaran diperbarui."
        : data.verified
          ? `Pembayaran ${formatRupiah(data.amount)} dicatat.`
          : `Pembayaran ${formatRupiah(data.amount)} dicatat dan menunggu verifikasi.`,
    redirectTo: backHref,
  });
  const { values, set, errors } = form;

  const invoice = invoiceOf(values.invoiceId);
  const transfer = values.method === "BANK_TRANSFER";

  // Jumlah yang sudah diketik admin tidak ditimpa sisa tagihan saat tagihan diganti
  const amountTouched = useRef(isEdit || initial.amount !== null);

  function changeInvoice(id: string) {
    set("invoiceId", id);
    const target = invoiceOf(id);
    if (target && !amountTouched.current) set("amount", target.outstanding);
  }

  const invoiceHint = isEdit
    ? "Pembayaran tidak bisa dipindah ke tagihan lain. Jika salah tagihan, hapus lalu catat ulang."
    : invoice
      ? `${invoice.tenantName}${invoice.roomCode ? ` · Kamar ${invoice.roomCode}` : ""} · Jatuh tempo ${formatDate(invoice.dueDate)}`
      : "Hanya tagihan terbit yang belum lunas.";

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Tagihan">
        <FormField label="Tagihan" htmlFor="invoiceId" required error={errors.invoiceId} hint={invoiceHint} className="col-12 lg:col-8">
          <Dropdown
            inputId="invoiceId"
            value={values.invoiceId || null}
            options={invoices}
            optionLabel="invoiceNumber"
            optionValue="id"
            onChange={(e) => changeInvoice(e.value ?? "")}
            valueTemplate={(i: PaymentInvoiceOption | null, props) =>
              i ? (
                <span>
                  <span className="font-medium">{i.invoiceNumber}</span> · {i.tenantName} · Sisa {formatRupiah(i.outstanding)}
                </span>
              ) : (
                <span>{props.placeholder}</span>
              )
            }
            itemTemplate={(i: PaymentInvoiceOption) => (
              <div className="flex align-items-center justify-content-between gap-3 w-full">
                <span>
                  <span className="font-medium">{i.invoiceNumber}</span> · {i.tenantName}
                  {i.roomCode && <span className="text-500"> · Kamar {i.roomCode}</span>}
                  <span className="block text-sm text-500">Sisa {formatRupiah(i.outstanding)}</span>
                </span>
                <Tag value={INVOICE_STATUS[i.status].label} severity={INVOICE_STATUS[i.status].severity} rounded />
              </div>
            )}
            filter
            filterBy="invoiceNumber,tenantName,roomCode"
            placeholder="Pilih tagihan"
            emptyMessage="Tidak ada tagihan yang belum lunas."
            emptyFilterMessage="Tagihan tidak ditemukan"
            disabled={isEdit}
            invalid={!!errors.invoiceId}
          />
        </FormField>

        {invoice && (
          <div className="col-12">
            <dl className="payment-invoice-summary">
              <div>
                <dt>Total Tagihan</dt>
                <dd>{formatRupiah(invoice.total)}</dd>
              </div>
              <div>
                <dt>Sudah Dibayar</dt>
                <dd>{formatRupiah(invoice.amountPaid)}</dd>
              </div>
              <div>
                <dt>{isEdit ? "Batas Pembayaran Ini" : "Sisa Tagihan"}</dt>
                <dd className="text-primary">{formatRupiah(invoice.outstanding)}</dd>
              </div>
            </dl>
            {invoice.awaitingCount > 0 && (
              <small className="block mt-2 text-orange-600">
                <i className="pi pi-exclamation-circle mr-1" aria-hidden />
                Ada {invoice.awaitingCount} pembayaran lain untuk tagihan ini yang masih menunggu verifikasi. Pastikan tidak
                tercatat dua kali.
              </small>
            )}
          </div>
        )}
      </FormSection>

      <FormSection title="Pembayaran">
        <FormField label="Metode" htmlFor="method" required error={errors.method} className={HALF}>
          <Dropdown
            inputId="method"
            value={values.method}
            options={METHOD_OPTIONS}
            onChange={(e) => set("method", e.value)}
            invalid={!!errors.method}
          />
        </FormField>
        <FormField
          label="Tanggal Bayar"
          htmlFor="paidDate"
          required
          error={errors.paidDate}
          hint={transfer ? "Tanggal transfer sesuai mutasi rekening." : "Tanggal uang diterima."}
          className={HALF}
        >
          <DateInput
            inputId="paidDate"
            value={values.paidDate}
            onChange={(v) => set("paidDate", v)}
            maxDate={todayIso()}
            invalid={!!errors.paidDate}
          />
        </FormField>
        <FormField
          label="Jumlah"
          htmlFor="amount"
          required
          error={errors.amount}
          hint={
            invoice
              ? `Maks. ${formatRupiah(invoice.outstanding)}. Isi lebih kecil untuk pembayaran sebagian (cicilan).`
              : "Pilih tagihan dulu untuk melihat sisa tagihan."
          }
          className={HALF}
        >
          <InputNumber
            inputId="amount"
            value={values.amount}
            onValueChange={(e) => {
              amountTouched.current = true;
              set("amount", e.value ?? null);
            }}
            {...rupiah}
            invalid={!!errors.amount}
          />
        </FormField>
      </FormSection>

      {transfer && (
        <FormSection title="Rekening Pengirim" description="Membantu mencocokkan pembayaran dengan mutasi rekening.">
          <FormField label="Bank Pengirim" htmlFor="senderBankName" error={errors.senderBankName} className={HALF}>
            <InputText
              id="senderBankName"
              value={values.senderBankName}
              onChange={(e) => set("senderBankName", e.target.value)}
              maxLength={100}
              placeholder="Mis. BCA, Mandiri, DANA"
              invalid={!!errors.senderBankName}
            />
          </FormField>
          <FormField label="Nama Pemilik Rekening" htmlFor="senderAccountName" error={errors.senderAccountName} className={HALF}>
            <InputText
              id="senderAccountName"
              value={values.senderAccountName}
              onChange={(e) => set("senderAccountName", e.target.value)}
              maxLength={100}
              placeholder="Sesuai nama di mutasi"
              invalid={!!errors.senderAccountName}
            />
          </FormField>
        </FormSection>
      )}

      <FormSection
        title="Bukti Pembayaran"
        description={transfer ? "Foto / tangkapan layar bukti transfer (opsional)." : "Foto kwitansi (opsional)."}
      >
        <FormField label="Foto Bukti" htmlFor="proof" error={errors.proof} className="col-12">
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

      {transfer && !isEdit && (
        <FormSection title="Verifikasi">
          <FormSwitch
            id="verified"
            label="Sudah dicek di mutasi rekening"
            description={
              values.verified
                ? "Langsung Terverifikasi: sisa tagihan langsung berkurang."
                : "Disimpan sebagai Menunggu Verifikasi; verifikasi setelah dana dicek masuk."
            }
            checked={values.verified}
            onChange={(v) => set("verified", v)}
          />
        </FormSection>
      )}
      {isEdit && awaiting && (
        <div className="mb-4">
          <small className="text-500">
            Pembayaran ini masih menunggu verifikasi. Setelah disimpan, verifikasi atau tolak dari halaman detail.
          </small>
        </div>
      )}

      <FormActions cancelHref={backHref} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
