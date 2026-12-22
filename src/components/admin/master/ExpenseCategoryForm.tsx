"use client";

import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useResourceForm } from "@/composables/useResourceForm";
import { expenseCategorySchema, type ExpenseCategoryFormValues } from "@/lib/validations/expense-category";
import { createExpenseCategoryAction, updateExpenseCategoryAction } from "@/server/actions/expense-categories";

const LIST_HREF = "/admin/master/kategori-pengeluaran";

export function ExpenseCategoryForm({ id, initial }: { id?: string; initial: ExpenseCategoryFormValues }) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: expenseCategorySchema,
    submit: (values) => (id ? updateExpenseCategoryAction(id, values) : createExpenseCategoryAction(values)),
    successMessage: (data) => (isEdit ? `Kategori ${data.name} diperbarui.` : `Kategori ${data.name} ditambahkan.`),
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Informasi Kategori" description="Dipakai saat mencatat pengeluaran operasional kos.">
        <FormField label="Nama Kategori" htmlFor="name" required hint="Contoh: Listrik, Gaji, Perawatan" error={errors.name} className="col-12 md:col-6">
          <InputText
            id="name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            invalid={!!errors.name}
            maxLength={40}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField
          label="Urutan Tampil"
          htmlFor="sortOrder"
          hint="Angka kecil tampil lebih dulu. Kosongkan untuk taruh paling akhir."
          error={errors.sortOrder}
          className="col-12 md:col-6"
        >
          <InputNumber
            inputId="sortOrder"
            value={values.sortOrder}
            onValueChange={(e) => set("sortOrder", e.value ?? null)}
            min={0}
            max={9999}
            useGrouping={false}
            invalid={!!errors.sortOrder}
          />
        </FormField>
        <FormField label="Keterangan" htmlFor="description" hint="Opsional, mis. Token listrik bulanan & tagihan PLN" error={errors.description} className="col-12">
          <InputTextarea
            id="description"
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            rows={2}
            autoResize
            maxLength={200}
            invalid={!!errors.description}
          />
        </FormField>
        <FormSwitch
          id="isActive"
          label="Aktif"
          description="Kategori nonaktif tidak bisa dipilih untuk pengeluaran baru. Data lama tetap aman."
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
        />
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
