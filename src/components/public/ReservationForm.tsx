"use client";

import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { useResourceForm } from "@/composables/useResourceForm";
import { GENDER } from "@/constants/status";
import { addDaysIso, todayIso } from "@/lib/utils/date";
import {
  RESERVATION_DURATIONS,
  RESERVATION_LIMITS,
  durationLabel,
  reservationSchema,
  type ReservationData,
  type ReservationFormValues,
} from "@/lib/validations/reservation";
import { createReservationAction } from "@/server/actions/reservations";
import type { ActiveTerms } from "@/server/queries/reservations";

const HALF = "col-12 md:col-6";
const GENDER_OPTIONS = (["MALE", "FEMALE"] as const).map((value) => ({ value, label: GENDER[value] }));
const DURATION_OPTIONS = RESERVATION_DURATIONS.map((value) => ({ value, label: durationLabel(value) }));

type ReservationFormProps = {
  room: { id: string; code: string };
  account: { fullName: string; phone: string; gender: "MALE" | "FEMALE" | null };
  /** S&K yang berlaku; null = belum diatur pengelola */
  terms: ActiveTerms | null;
};

export function ReservationForm({ room, account, terms }: ReservationFormProps) {
  const today = todayIso();
  const form = useResourceForm<ReservationFormValues, ReservationData>({
    initial: { ...account, moveInDate: "", durationMonths: 1, notes: "", acceptTerms: false },
    schema: reservationSchema,
    submit: (values) => createReservationAction(room.id, values),
    successMessage: () => "Reservasi terkirim. Pengelola akan memeriksanya.",
    redirectTo: "/reservasi",
  });
  const { values, set, errors } = form;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Data Diri">
        <FormField label="Nama Lengkap" htmlFor="fullName" required error={errors.fullName} className={HALF}>
          <InputText id="fullName" value={values.fullName} onChange={(e) => set("fullName", e.target.value)} maxLength={100} invalid={!!errors.fullName} />
        </FormField>
        <FormField label="No. HP / WhatsApp" htmlFor="phone" required error={errors.phone} className={HALF}>
          <InputText id="phone" type="tel" value={values.phone} onChange={(e) => set("phone", e.target.value)} maxLength={16} placeholder="081234567890" invalid={!!errors.phone} />
        </FormField>
        <FormField label="Jenis Kelamin" htmlFor="gender" required error={errors.gender} className={HALF}>
          <Dropdown inputId="gender" value={values.gender} options={GENDER_OPTIONS} onChange={(e) => set("gender", e.value)} placeholder="Pilih" invalid={!!errors.gender} />
        </FormField>
      </FormSection>

      <FormSection title="Rencana Sewa">
        <FormField
          label="Tanggal Masuk"
          htmlFor="moveInDate"
          required
          error={errors.moveInDate}
          hint={`Maksimal ${RESERVATION_LIMITS.moveInMaxDays} hari dari sekarang.`}
          className={HALF}
        >
          <DateInput
            inputId="moveInDate"
            value={values.moveInDate}
            onChange={(v) => set("moveInDate", v)}
            minDate={today}
            maxDate={addDaysIso(today, RESERVATION_LIMITS.moveInMaxDays)}
            invalid={!!errors.moveInDate}
          />
        </FormField>
        <FormField label="Lama Sewa" htmlFor="durationMonths" required error={errors.durationMonths} className={HALF}>
          <Dropdown inputId="durationMonths" value={values.durationMonths} options={DURATION_OPTIONS} onChange={(e) => set("durationMonths", e.value)} invalid={!!errors.durationMonths} />
        </FormField>
        <FormField label="Catatan" htmlFor="notes" error={errors.notes} hint="Opsional. Mis. membawa kendaraan." className="col-12">
          <InputTextarea id="notes" value={values.notes} onChange={(e) => set("notes", e.target.value)} rows={3} autoResize maxLength={500} invalid={!!errors.notes} />
        </FormField>
      </FormSection>

      {terms && (
        <FormSection title="Syarat & Ketentuan">
          <div className="col-12">
            <div className="terms-box" tabIndex={0} role="region" aria-label={terms.title}>
              <strong className="block mb-2">{terms.title}</strong>
              {terms.content}
            </div>
            <label htmlFor="acceptTerms" className="flex align-items-center gap-2 mt-3">
              <Checkbox inputId="acceptTerms" checked={values.acceptTerms} onChange={(e) => set("acceptTerms", !!e.checked)} invalid={!!errors.acceptTerms} />
              Saya sudah membaca dan menyetujui syarat di atas.
            </label>
            {errors.acceptTerms && (
              <small className="p-error block mt-1" role="alert">
                {errors.acceptTerms}
              </small>
            )}
          </div>
        </FormSection>
      )}

      <FormActions cancelHref={`/kamar/${room.id}`} pending={form.pending} submitLabel="Kirim Reservasi" submitIcon="pi pi-send" />
    </form>
  );
}
