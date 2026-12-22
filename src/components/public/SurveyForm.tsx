"use client";

import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { SurveySlotFields } from "@/components/shared/SurveySlotFields";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { useResourceForm } from "@/composables/useResourceForm";
import { SURVEY_LIMITS, surveySchema } from "@/lib/validations/survey";
import { createSurveyAction } from "@/server/actions/surveys";

const HALF = "col-12 md:col-6";

type SurveyFormProps = {
  roomId: string;
  account: { fullName: string; phone: string };
  rooms: { value: string; label: string }[];
  booked: string[];
};

export function SurveyForm({ roomId, account, rooms, booked }: SurveyFormProps) {
  const form = useResourceForm({
    initial: { roomId, ...account, date: "", time: "", notes: "" },
    schema: surveySchema,
    submit: createSurveyAction,
    successMessage: () => "Janji survey terkirim. Tunggu konfirmasi pengelola.",
    redirectTo: "/survey",
  });
  const { values, set, setValues, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Jadwal Kunjungan">
        <FormField label="Kamar" htmlFor="roomId" error={errors.roomId} className="col-12">
          <Dropdown
            inputId="roomId"
            value={values.roomId}
            options={[{ value: "", label: "Belum tahu, ingin lihat-lihat dulu" }, ...rooms]}
            onChange={(e) => set("roomId", e.value ?? "")}
            invalid={!!errors.roomId}
          />
        </FormField>
        <SurveySlotFields
          date={values.date}
          time={values.time}
          onChange={(patch) => {
            setValues((v) => ({ ...v, ...patch }));
            for (const key of Object.keys(patch) as ("date" | "time")[]) form.setFieldError(key, undefined);
          }}
          errors={errors}
          booked={booked}
          leadHours={SURVEY_LIMITS.leadHours}
        />
      </FormSection>

      <FormSection title="Data Diri">
        <FormField label="Nama Lengkap" htmlFor="fullName" required error={errors.fullName} className={HALF}>
          <InputText id="fullName" value={values.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={100} invalid={!!errors.fullName} />
        </FormField>
        <FormField label="No. HP / WhatsApp" htmlFor="phone" required error={errors.phone} className={HALF}>
          <InputText id="phone" type="tel" value={values.phone} onChange={(e) => set("phone", e.target.value)} maxLength={16} placeholder="081234567890" invalid={!!errors.phone} />
        </FormField>
        <FormField label="Catatan" htmlFor="notes" error={errors.notes} hint="Opsional. Mis. datang berdua dengan orang tua." className="col-12">
          <InputTextarea id="notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} rows={3} autoResize maxLength={500} invalid={!!errors.notes} />
        </FormField>
      </FormSection>

      <FormActions cancelHref={roomId ? `/kamar/${roomId}` : "/survey"} pending={form.pending} submitLabel="Kirim Janji" submitIcon="pi pi-send" />
    </form>
  );
}
