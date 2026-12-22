"use client";

import { useState } from "react";
import { Dropdown } from "primereact/dropdown";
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
  EXPENSE_RECEIPT_LIMITS,
  expenseSchema,
  type ExpenseFormFields,
  type ExpenseFormValues,
} from "@/lib/validations/expense";
import { createExpenseAction, updateExpenseAction } from "@/server/actions/expenses";
import type { ExpenseCategoryOption } from "@/server/queries/expenses";
import type { FormResult } from "@/types/action";

const LIST_HREF = "/admin/keuangan/pengeluaran";
const HALF = "col-12 md:col-6";

type ExpenseFormProps = {
  /** Diisi saat mode Ubah */
  expenseId?: string;
  initial: ExpenseFormValues;
  categories: ExpenseCategoryOption[];
  receiptUrl?: string | null;
};

export function ExpenseForm({ expenseId, initial, categories, receiptUrl }: ExpenseFormProps) {
  const [photos, setPhotos] = useState<PhotoItem[]>(
    receiptUrl && expenseId ? [{ key: "receipt", id: expenseId, url: receiptUrl }] : [],
  );
  const form = useResourceForm({
    initial,
    schema: expenseSchema,
    submit: (values): Promise<FormResult<ExpenseFormFields>> => {
      const receipt = buildPhotoForm(photos);
      return expenseId ? updateExpenseAction(expenseId, values, receipt) : createExpenseAction(values, receipt);
    },
    successMessage: (data) =>
      expenseId ? "Pengeluaran diperbarui." : `Pengeluaran ${formatRupiah(data.amount)} dicatat.`,
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Pengeluaran">
        <FormField label="Tanggal" htmlFor="expenseDate" required error={errors.expenseDate} className={HALF}>
          <DateInput
            inputId="expenseDate"
            value={values.expenseDate}
            onChange={(v) => set("expenseDate", v)}
            maxDate={todayIso()}
            invalid={!!errors.expenseDate}
          />
        </FormField>
        <FormField
          label="Kategori"
          htmlFor="categoryId"
          required
          error={errors.categoryId}
          hint="Atur pilihannya di Master Data → Kategori Pengeluaran."
          className={HALF}
        >
          <Dropdown
            inputId="categoryId"
            value={values.categoryId || null}
            options={categories}
            onChange={(e) => set("categoryId", e.value ?? "")}
            placeholder="Pilih kategori"
            emptyMessage="Belum ada kategori aktif"
            invalid={!!errors.categoryId}
          />
        </FormField>
        <FormField label="Jumlah" htmlFor="amount" required error={errors.amount} className={HALF}>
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
        <FormField label="Dibayar Kepada" htmlFor="vendor" error={errors.vendor} className={HALF}>
          <InputText
            id="vendor"
            value={values.vendor}
            onChange={(e) => set("vendor", e.target.value)}
            maxLength={100}
            placeholder="Mis. PLN, Toko Bangunan Jaya"
            invalid={!!errors.vendor}
          />
        </FormField>
        <FormField label="Keterangan" htmlFor="description" required error={errors.description} className="col-12">
          <InputText
            id="description"
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            maxLength={200}
            placeholder="Mis. Token listrik bulan Desember"
            invalid={!!errors.description}
          />
        </FormField>
      </FormSection>

      <FormSection title="Struk" description="Foto struk atau nota (opsional). Hanya bisa dibuka admin.">
        <FormField label="Foto Struk" htmlFor="receipt" error={errors.receipt} className="col-12">
          <PhotoUploader
            id="receipt"
            value={photos}
            onChange={(items) => {
              setPhotos(items);
              form.setFieldError("receipt", undefined);
            }}
            onReject={(message) => form.setFieldError("receipt", message)}
            limits={EXPENSE_RECEIPT_LIMITS}
            invalid={!!errors.receipt}
            disabled={form.pending}
          />
        </FormField>
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={Boolean(expenseId)} pending={form.pending} />
    </form>
  );
}
