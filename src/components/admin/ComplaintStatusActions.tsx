"use client";

/**
 * Aksi tiket komplain yang dipakai di tabel dan halaman detail:
 *  - Proses / Atur : prioritas, penanggung jawab, catatan (Terkirim → Diproses)
 *  - Selesaikan    : catatan penyelesaian wajib
 *  - Buka Lagi     : alasan wajib
 *
 * const actions = useComplaintActions(admins);
 * actions.handle(ticket); return <>{...}{actions.dialog}</>;
 */

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/composables/useToast";
import { COMPLAINT_PRIORITY } from "@/constants/status";
import {
  COMPLAINT_NOTE_MAX,
  COMPLAINT_PRIORITIES,
  complaintNoteSchema,
  handleComplaintSchema,
  type HandleComplaintValues,
} from "@/lib/validations/complaint";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { handleComplaintAction, reopenComplaintAction, resolveComplaintAction } from "@/server/actions/complaints";
import type { AdminOption, ComplaintActionTarget } from "@/server/queries/complaints";
import type { FieldErrors, FormResult } from "@/types/action";

type Kind = "handle" | "resolve" | "reopen";

const PRIORITY_OPTIONS = COMPLAINT_PRIORITIES.map((value) => ({ value, label: COMPLAINT_PRIORITY[value].label }));

export function useComplaintActions(admins: AdminOption[]) {
  const [open, setOpen] = useState<{ kind: Kind; ticket: ComplaintActionTarget } | null>(null);
  const show = (kind: Kind) => (ticket: ComplaintActionTarget) => setOpen({ kind, ticket });

  return {
    handle: show("handle"),
    resolve: show("resolve"),
    reopen: show("reopen"),
    dialog: open && (
      <ComplaintDialog key={`${open.kind}-${open.ticket.id}`} {...open} admins={admins} onClose={() => setOpen(null)} />
    ),
  };
}

type DialogProps = { kind: Kind; ticket: ComplaintActionTarget; admins: AdminOption[]; onClose: () => void };

function dialogText(kind: Kind, isNew: boolean) {
  if (kind === "resolve") {
    return {
      header: "Selesaikan Komplain",
      button: "Selesaikan",
      noteLabel: "Catatan Penyelesaian",
      placeholder: "Mis. Freon AC sudah diisi ulang dan suhu kembali normal",
      hint: "Terlihat oleh penghuni. Setelah selesai, penghuni bisa memberi penilaian.",
      done: "diselesaikan",
    };
  }
  if (kind === "reopen") {
    return {
      header: "Buka Lagi Komplain",
      button: "Buka Lagi",
      noteLabel: "Alasan",
      placeholder: "Mis. Kerusakan yang sama muncul lagi",
      hint: "Terlihat oleh penghuni. Status kembali Diproses dan penilaian lama dihapus.",
      done: "dibuka lagi",
    };
  }
  return {
    header: isNew ? "Proses Komplain" : "Atur Penanganan",
    button: isNew ? "Proses" : "Simpan",
    noteLabel: "Catatan untuk Penghuni",
    placeholder: "Mis. Teknisi dijadwalkan besok pukul 10.00",
    hint: "Opsional. Jika diisi, tampil di riwayat dan penghuni mendapat notifikasi.",
    done: isNew ? "sedang diproses" : "diperbarui",
  };
}

function ComplaintDialog({ kind, ticket, admins, onClose }: DialogProps) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<HandleComplaintValues>({
    priority: ticket.priority,
    // Penanggung jawab yang sudah nonaktif tidak ada di pilihan → kosongkan
    assigneeId: admins.some((a) => a.value === ticket.assigneeId) ? ticket.assigneeId : null,
    note: "",
  });
  const [errors, setErrors] = useState<FieldErrors<HandleComplaintValues>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const text = dialogText(kind, ticket.status === "SUBMITTED");

  function set<K extends keyof HandleComplaintValues>(key: K, value: HandleComplaintValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function send(): Promise<FormResult<HandleComplaintValues>> {
    if (kind === "handle") return handleComplaintAction(ticket.id, values);
    const action = kind === "resolve" ? resolveComplaintAction : reopenComplaintAction;
    return action(ticket.id, { note: values.note });
  }

  function submit() {
    setFormError(undefined);
    const parsed = (kind === "handle" ? handleComplaintSchema : complaintNoteSchema).safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }
    startTransition(async () => {
      const result = await send();
      if (result.ok) {
        toast.success(`Komplain ${ticket.ticketNumber} ${text.done}.`);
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
      <Button type="button" label="Batal" severity="secondary" outlined onClick={onClose} disabled={pending} />
      <Button type="button" label={text.button} icon="pi pi-check" onClick={submit} loading={pending} />
    </div>
  );

  return (
    <Dialog
      visible
      onHide={() => !pending && onClose()}
      header={text.header}
      footer={footer}
      style={{ width: "34rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      <div className="flex flex-column gap-3">
        <p className="m-0 text-600">
          {ticket.ticketNumber} · {ticket.title}
        </p>
        {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
        <div className="grid">
          {kind === "handle" && (
            <>
              <FormField label="Prioritas" htmlFor="ticketPriority" required error={errors.priority} className="col-12 md:col-6">
                <Dropdown
                  inputId="ticketPriority"
                  value={values.priority}
                  options={PRIORITY_OPTIONS}
                  onChange={(e) => set("priority", e.value)}
                  invalid={!!errors.priority}
                />
              </FormField>
              <FormField label="Ditangani Oleh" htmlFor="ticketAssignee" error={errors.assigneeId} className="col-12 md:col-6">
                <Dropdown
                  inputId="ticketAssignee"
                  value={values.assigneeId}
                  options={admins}
                  onChange={(e) => set("assigneeId", e.value ?? null)}
                  placeholder="Belum ditentukan"
                  showClear
                  invalid={!!errors.assigneeId}
                />
              </FormField>
            </>
          )}
          <FormField
            label={text.noteLabel}
            htmlFor="ticketNote"
            required={kind !== "handle"}
            error={errors.note}
            hint={text.hint}
            className="col-12"
          >
            <InputTextarea
              id="ticketNote"
              value={values.note}
              onChange={(e) => set("note", e.target.value)}
              rows={3}
              autoResize
              maxLength={COMPLAINT_NOTE_MAX}
              placeholder={text.placeholder}
              invalid={!!errors.note}
              autoFocus={kind !== "handle"}
            />
          </FormField>
        </div>
      </div>
    </Dialog>
  );
}
