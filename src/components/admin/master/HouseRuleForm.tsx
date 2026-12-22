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
import { houseRuleSchema, type HouseRuleFormValues } from "@/lib/validations/house-rule";
import { createHouseRuleAction, updateHouseRuleAction } from "@/server/actions/house-rules";

const LIST_HREF = "/admin/master/aturan-kos";

export function HouseRuleForm({ id, initial }: { id?: string; initial: HouseRuleFormValues }) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: houseRuleSchema,
    submit: (values) => (id ? updateHouseRuleAction(id, values) : createHouseRuleAction(values)),
    successMessage: () => (isEdit ? "Aturan diperbarui." : "Aturan ditambahkan."),
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Isi Aturan" description="Tulis singkat dan jelas, satu aturan per butir.">
        <FormField label="Judul" htmlFor="title" required hint="Contoh: Jam Malam" error={errors.title} className="col-12 md:col-8">
          <InputText
            id="title"
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
            invalid={!!errors.title}
            maxLength={100}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField
          label="Urutan Tampil"
          htmlFor="sortOrder"
          hint="Kosongkan untuk taruh paling akhir."
          error={errors.sortOrder}
          className="col-12 md:col-4"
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
        <FormField
          label="Isi Aturan"
          htmlFor="content"
          required
          hint="Contoh: Gerbang dikunci pukul 22.00. Tamu wajib lapor ke pengelola."
          error={errors.content}
          className="col-12"
        >
          <InputTextarea
            id="content"
            value={values.content}
            onChange={(e) => set("content", e.target.value)}
            rows={5}
            autoResize
            maxLength={2000}
            invalid={!!errors.content}
          />
        </FormField>
        <FormSwitch
          id="isActive"
          label="Aktif"
          description="Aturan aktif tampil untuk penghuni dan calon penghuni."
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
        />
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
