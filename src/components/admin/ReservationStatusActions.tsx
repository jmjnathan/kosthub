"use client";

/**
 * Aksi reservasi yang dipakai di tabel dan halaman detail:
 *  - Setujui          : isi batas waktu kamar ditahan
 *  - Tolak / Batalkan : alasan wajib, terlihat oleh pemesan
 */

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { DateInput } from "@/components/ui/DateInput";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/composables/useToast";
import { addDaysIso, todayIso } from "@/lib/utils/date";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { RESERVATION_LIMITS, approveReservationSchema, reservationReasonSchema } from "@/lib/validations/reservation";
import { approveReservationAction, declineReservationAction } from "@/server/actions/reservations";
import type { ReservationActionTarget } from "@/server/queries/reservations";
import type { FieldErrors, FormResult } from "@/types/action";

type Kind = "approve" | "decline";
type Values = { holdUntil: string; reason: string };

export const leaseHref = (r: { id: string }) => `/admin/kontrak/baru?reservasi=${r.id}`;

export function useReservationActions() {
  const [open, setOpen] = useState<{ kind: Kind; reservation: ReservationActionTarget } | null>(null);
  return {
    approve: (reservation: ReservationActionTarget) => setOpen({ kind: "approve", reservation }),
    decline: (reservation: ReservationActionTarget) => setOpen({ kind: "decline", reservation }),
    dialog: open && (
      <ReservationDialog key={`${open.kind}-${open.reservation.id}`} {...open} onClose={() => setOpen(null)} />
    ),
  };
}

function ReservationDialog({
  kind,
  reservation: r,
  onClose,
}: {
  kind: Kind;
  reservation: ReservationActionTarget;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const today = todayIso();
  const [values, setValues] = useState<Values>({ holdUntil: r.moveInDate > today ? r.moveInDate : today, reason: "" });
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const approving = kind === "approve";
  const verb = approving ? "Setujui" : r.status === "PENDING" ? "Tolak" : "Batalkan";

  function change(patch: Partial<Values>) {
    setValues((v) => ({ ...v, ...patch }));
    setErrors({});
  }

  function submit() {
    setFormError(undefined);
    const parsed = (approving ? approveReservationSchema : reservationReasonSchema).safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      const result: FormResult<Values> = approving
        ? await approveReservationAction(r.id, { holdUntil: values.holdUntil })
        : await declineReservationAction(r.id, { reason: values.reason });
      if (result.ok) {
        toast.success(`Reservasi ${r.code} ${approving ? "disetujui" : r.status === "PENDING" ? "ditolak" : "dibatalkan"}.`);
        onClose();
        router.refresh();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  const footer = (
    <div className="flex justify-content-end gap-2">
      <Button type="button" label="Tutup" severity="secondary" outlined onClick={onClose} disabled={pending} />
      <Button
        type="button"
        label={verb}
        icon={approving ? "pi pi-check" : "pi pi-times"}
        severity={approving ? "success" : "danger"}
        onClick={submit}
        loading={pending}
      />
    </div>
  );

  return (
    <Dialog
      visible
      onHide={() => !pending && onClose()}
      header={`${verb} Reservasi`}
      footer={footer}
      style={{ width: "32rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      <div className="flex flex-column gap-3">
        <p className="m-0 text-600">
          {r.code} · {r.fullName} · Kamar {r.roomCode}
        </p>
        {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
        <div className="grid">
          {approving ? (
            <FormField
              label="Tahan Kamar Sampai"
              htmlFor="holdUntil"
              required
              error={errors.holdUntil}
              hint="Kamar berstatus Dipesan sampai tanggal ini. Jika kontrak belum dibuat, kamar otomatis tersedia lagi."
              className="col-12"
            >
              <DateInput
                inputId="holdUntil"
                value={values.holdUntil}
                onChange={(holdUntil) => change({ holdUntil })}
                minDate={today}
                maxDate={addDaysIso(r.moveInDate > today ? r.moveInDate : today, RESERVATION_LIMITS.holdAfterMoveInDays)}
                invalid={!!errors.holdUntil}
              />
            </FormField>
          ) : (
            <FormField
              label="Alasan"
              htmlFor="declineReason"
              required
              error={errors.reason}
              hint="Terlihat oleh pemesan."
              className="col-12"
            >
              <InputTextarea
                id="declineReason"
                value={values.reason}
                onChange={(e) => change({ reason: e.target.value })}
                rows={3}
                autoResize
                maxLength={300}
                placeholder="Mis. Kamar akan direnovasi"
                invalid={!!errors.reason}
                autoFocus
              />
            </FormField>
          )}
        </div>
      </div>
    </Dialog>
  );
}
