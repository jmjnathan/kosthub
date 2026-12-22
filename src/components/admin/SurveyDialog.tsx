"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { SurveySlotFields } from "@/components/shared/SurveySlotFields";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/composables/useToast";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { slotLabel, surveyReasonSchema, surveyScheduleSchema } from "@/lib/validations/survey";
import { declineSurveyAction, scheduleSurveyAction } from "@/server/actions/surveys";
import type { SurveyRow } from "@/server/queries/surveys";
import type { FieldErrors, FormResult } from "@/types/action";

type Values = { date: string; time: string; note: string; reason: string };

type SurveyDialogProps = {
  /** schedule: konfirmasi / ubah jadwal · decline: batalkan dengan alasan */
  kind: "schedule" | "decline";
  survey: SurveyRow;
  booked: string[];
  onClose: () => void;
};

export function SurveyDialog({ kind, survey: s, booked, onClose }: SurveyDialogProps) {
  const router = useRouter();
  const toast = useToast();
  const scheduling = kind === "schedule";
  const [values, setValues] = useState<Values>({
    // Jadwal yang sudah lewat harus dipilih ulang
    date: s.isPast ? "" : s.date,
    time: s.isPast ? "" : s.time,
    note: s.adminNote ?? "",
    reason: "",
  });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const title = !scheduling ? "Batalkan Janji Survey" : s.status === "REQUESTED" ? "Konfirmasi Janji Survey" : "Ubah Jadwal Survey";

  function change(patch: Partial<Values>) {
    setValues((v) => ({ ...v, ...patch }));
    setErrors({});
  }

  function submit() {
    setFormError(undefined);
    const parsed = (scheduling ? surveyScheduleSchema : surveyReasonSchema).safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      const result: FormResult<Values> = scheduling
        ? await scheduleSurveyAction(s.id, { date: values.date, time: values.time, note: values.note })
        : await declineSurveyAction(s.id, { reason: values.reason });
      if (result.ok) {
        toast.success(scheduling ? `Jadwal ${s.fullName} dikonfirmasi.` : `Janji ${s.fullName} dibatalkan.`);
        onClose();
        router.refresh();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  return (
    <Dialog
      visible
      onHide={() => !pending && onClose()}
      header={title}
      footer={
        <div className="flex justify-content-end gap-2">
          <Button type="button" label="Tutup" severity="secondary" outlined onClick={onClose} disabled={pending} />
          <Button
            type="button"
            label={!scheduling ? "Batalkan Janji" : s.status === "REQUESTED" ? "Konfirmasi" : "Simpan Jadwal"}
            icon={scheduling ? "pi pi-check" : "pi pi-times"}
            severity={scheduling ? "success" : "danger"}
            onClick={submit}
            loading={pending}
          />
        </div>
      }
      style={{ width: "34rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      <div className="flex flex-column gap-3">
        <p className="m-0 text-600 line-height-3">
          {s.fullName} · {s.phone}
          <span className="block">
            Diminta: {slotLabel(s.date, s.time)}
            {s.roomCode && ` · Kamar ${s.roomCode}`}
          </span>
        </p>
        {s.notes && <p className="m-0 white-space-pre-line ticket-text">“{s.notes}”</p>}
        {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
        <div className="grid">
          {scheduling ? (
            <>
              <SurveySlotFields
                date={values.date}
                time={values.time}
                onChange={change}
                errors={errors}
                booked={booked.filter((slot) => slot !== s.slot)}
                leadHours={0}
              />
              <FormField label="Pesan untuk Tamu" htmlFor="note" error={errors.note} hint="Opsional. Mis. temui Pak Budi di pos depan." className="col-12">
                <InputTextarea id="note" value={values.note} onChange={(e) => change({ note: e.target.value })} rows={2} autoResize maxLength={300} invalid={!!errors.note} />
              </FormField>
            </>
          ) : (
            <FormField label="Alasan" htmlFor="reason" required error={errors.reason} hint="Terlihat oleh tamu." className="col-12">
              <InputTextarea id="reason" value={values.reason} onChange={(e) => change({ reason: e.target.value })} rows={3} autoResize maxLength={300} invalid={!!errors.reason} autoFocus />
            </FormField>
          )}
        </div>
      </div>
    </Dialog>
  );
}
