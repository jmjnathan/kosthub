"use client";

import { useState } from "react";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { PhotoUploader, buildPhotoForm, type PhotoItem } from "@/components/ui/PhotoUploader";
import { useResourceForm } from "@/composables/useResourceForm";
import {
  COMPLAINT_FORM_DEFAULTS,
  COMPLAINT_PHOTO_LIMITS,
  complaintSchema,
  type ComplaintData,
  type ComplaintFormFields,
  type ComplaintFormValues,
} from "@/lib/validations/complaint";
import { createComplaintAction } from "@/server/actions/complaints";

type ComplaintFormProps = {
  categories: { value: string; label: string }[];
  /** Kamar dari kontrak aktif; null = belum punya kontrak aktif */
  roomCode: string | null;
};

const LIST = "/portal/komplain";

export function ComplaintForm({ categories, roomCode }: ComplaintFormProps) {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const form = useResourceForm<ComplaintFormValues, ComplaintData, ComplaintFormFields>({
    initial: COMPLAINT_FORM_DEFAULTS,
    schema: complaintSchema,
    submit: (values) => createComplaintAction(values, buildPhotoForm(photos)),
    successMessage: () => "Komplain terkirim. Pengelola akan segera menanggapinya.",
    redirectTo: LIST,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection
        title="Isi Komplain"
        description={roomCode ? `Komplain dikirim untuk kamar ${roomCode}.` : "Jelaskan juga lokasinya, karena Anda belum punya kontrak aktif."}
      >
        <FormField label="Kategori" htmlFor="categoryId" required error={errors.categoryId} className="col-12 md:col-6">
          <Dropdown
            inputId="categoryId"
            value={values.categoryId || null}
            options={categories}
            onChange={(e) => set("categoryId", e.value ?? "")}
            placeholder="Pilih kategori"
            emptyMessage="Belum ada kategori"
            invalid={!!errors.categoryId}
          />
        </FormField>
        <FormField label="Judul" htmlFor="title" required error={errors.title} className="col-12 md:col-6">
          <InputText
            id="title"
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
            maxLength={100}
            placeholder="Mis. AC kurang dingin"
            invalid={!!errors.title}
          />
        </FormField>
        <FormField
          label="Penjelasan"
          htmlFor="description"
          required
          error={errors.description}
          hint="Sebutkan apa yang terjadi dan sejak kapan."
          className="col-12"
        >
          <InputTextarea
            id="description"
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            rows={5}
            autoResize
            maxLength={2000}
            invalid={!!errors.description}
          />
        </FormField>
        <FormField
          label="Foto"
          htmlFor="photos"
          error={errors.photos}
          hint="Opsional. Foto membantu pengelola menyiapkan perbaikan."
          className="col-12"
        >
          <PhotoUploader
            id="photos"
            value={photos}
            onChange={(items) => {
              setPhotos(items);
              form.setFieldError("photos", undefined);
            }}
            onReject={(message) => form.setFieldError("photos", message)}
            limits={COMPLAINT_PHOTO_LIMITS}
            sortable={false}
            invalid={!!errors.photos}
            disabled={form.pending}
          />
        </FormField>
      </FormSection>

      <FormActions cancelHref={LIST} pending={form.pending} submitLabel="Kirim Komplain" submitIcon="pi pi-send" />
    </form>
  );
}
