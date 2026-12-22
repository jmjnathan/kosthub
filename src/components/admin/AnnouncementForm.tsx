"use client";

import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useResourceForm } from "@/composables/useResourceForm";
import { announcementSchema, isLiveNow, type AnnouncementFormValues } from "@/lib/validations/announcement";
import { saveAnnouncementAction } from "@/server/actions/announcements";

const LIST_HREF = "/admin/pengumuman";
const HALF = "col-12 md:col-6";

export function AnnouncementForm({ id, initial }: { id?: string; initial: AnnouncementFormValues }) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: announcementSchema,
    submit: (values) => saveAnnouncementAction(id ?? null, values),
    successMessage: (d) =>
      d.notify && isLiveNow(d) ? "Pengumuman disimpan dan dikirim ke penghuni." : "Pengumuman disimpan.",
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;
  const live = isLiveNow(values);

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Isi Pengumuman">
        <FormField label="Judul" htmlFor="title" required error={errors.title} className="col-12">
          <InputText
            id="title"
            value={values.title}
            onChange={(e) => set("title", e.target.value)}
            maxLength={100}
            placeholder="Mis. Pemadaman Air"
            invalid={!!errors.title}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField label="Isi" htmlFor="content" required error={errors.content} className="col-12">
          <InputTextarea
            id="content"
            value={values.content}
            onChange={(e) => set("content", e.target.value)}
            rows={5}
            autoResize
            maxLength={2000}
            placeholder="Mis. Air mati Sabtu pukul 09.00–12.00 karena perbaikan pompa."
            invalid={!!errors.content}
          />
        </FormField>
      </FormSection>

      <FormSection title="Penayangan">
        <FormField label="Tampil Mulai" htmlFor="startDate" required error={errors.startDate} className={HALF}>
          <DateInput inputId="startDate" value={values.startDate} onChange={(v) => set("startDate", v)} invalid={!!errors.startDate} />
        </FormField>
        <FormField
          label="Tampil Sampai"
          htmlFor="endDate"
          error={errors.endDate}
          hint="Kosongkan jika tanpa batas."
          className={HALF}
        >
          <DateInput
            inputId="endDate"
            value={values.endDate}
            onChange={(v) => set("endDate", v)}
            minDate={values.startDate || undefined}
            invalid={!!errors.endDate}
          />
        </FormField>
        <FormSwitch
          id="isPublished"
          label="Terbitkan"
          description="Matikan untuk menyimpan sebagai draf."
          checked={values.isPublished}
          onChange={(v) => set("isPublished", v)}
          className={HALF}
        />
        <FormSwitch
          id="isPinned"
          label="Sematkan di atas"
          description="Untuk pengumuman penting."
          checked={values.isPinned}
          onChange={(v) => set("isPinned", v)}
          className={HALF}
        />
        <FormSwitch
          id="notify"
          label="Kirim notifikasi ke penghuni"
          description={
            live
              ? "Semua penghuni dengan kontrak aktif mendapat notifikasi saat disimpan."
              : "Hanya bisa untuk pengumuman yang langsung tayang."
          }
          checked={values.notify && live}
          onChange={(v) => set("notify", v)}
          disabled={!live}
        />
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
