"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { InputTextarea } from "primereact/inputtextarea";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/composables/useToast";
import { COMPLAINT_NOTE_MAX, complaintNoteSchema } from "@/lib/validations/complaint";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { commentComplaintAction } from "@/server/actions/complaints";

/** Kotak komentar di bawah riwayat tiket (admin & penghuni) */
export function ComplaintCommentForm({ complaintId, hint }: { complaintId: string; hint: string }) {
  const router = useRouter();
  const toast = useToast();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = complaintNoteSchema.safeParse({ note });
    if (!parsed.success) {
      setError(firstFieldErrors<"note">(parsed.error).note);
      return;
    }
    startTransition(async () => {
      const result = await commentComplaintAction(complaintId, { note });
      if (!result.ok) {
        setError(result.fieldErrors?.note ?? result.error);
        return;
      }
      setNote("");
      toast.success("Komentar terkirim.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="ticket-comment">
      <FormField label="Tulis Komentar" htmlFor="complaintNote" error={error} hint={hint}>
        <InputTextarea
          id="complaintNote"
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setError(undefined);
          }}
          rows={3}
          autoResize
          maxLength={COMPLAINT_NOTE_MAX}
          invalid={!!error}
          disabled={pending}
        />
      </FormField>
      <div className="flex justify-content-end mt-2">
        <Button type="submit" label="Kirim" icon="pi pi-send" loading={pending} />
      </div>
    </form>
  );
}
