"use client";

import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { IconPicker } from "@/components/ui/IconPicker";
import { useResourceForm } from "@/composables/useResourceForm";
import { complaintCategorySchema, type ComplaintCategoryFormValues } from "@/lib/validations/complaint-category";
import { createComplaintCategoryAction, updateComplaintCategoryAction } from "@/server/actions/complaint-categories";

const LIST_HREF = "/admin/master/kategori-komplain";

export function ComplaintCategoryForm({ id, initial }: { id?: string; initial: ComplaintCategoryFormValues }) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: complaintCategorySchema,
    submit: (values) => (id ? updateComplaintCategoryAction(id, values) : createComplaintCategoryAction(values)),
    successMessage: (data) => (isEdit ? `Kategori ${data.name} diperbarui.` : `Kategori ${data.name} ditambahkan.`),
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Informasi Kategori" description="Dipilih penghuni saat mengirim tiket komplain.">
        <FormField label="Nama Kategori" htmlFor="name" required hint="Contoh: AC, Air, Listrik" error={errors.name} className="col-12 md:col-6">
          <InputText
            id="name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            invalid={!!errors.name}
            maxLength={40}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField label="Ikon" htmlFor="icon" hint="Kosongkan untuk memakai ikon ✓." error={errors.icon} className="col-12 md:col-6">
          <IconPicker inputId="icon" value={values.icon} onChange={(v) => set("icon", v)} invalid={!!errors.icon} />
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
        <FormSwitch
          id="isActive"
          label="Aktif"
          description="Kategori nonaktif tidak bisa dipilih untuk tiket baru. Tiket lama tetap aman."
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
        />
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
