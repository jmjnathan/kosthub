"use client";

import { Button } from "primereact/button";
import { useComplaintActions } from "@/components/admin/ComplaintStatusActions";
import type { AdminOption, ComplaintActionTarget } from "@/server/queries/complaints";

/** Tombol di kanan judul Detail Komplain: belum selesai → Proses/Atur · Selesaikan; selesai → Buka Lagi */
export function ComplaintDetailActions({ ticket, admins }: { ticket: ComplaintActionTarget; admins: AdminOption[] }) {
  const actions = useComplaintActions(admins);
  const isNew = ticket.status === "SUBMITTED";

  return (
    <>
      {ticket.status === "RESOLVED" ? (
        <Button type="button" label="Buka Lagi" icon="pi pi-replay" severity="secondary" outlined onClick={() => actions.reopen(ticket)} />
      ) : (
        <>
          <Button
            type="button"
            label={isNew ? "Proses" : "Atur Penanganan"}
            icon={isNew ? "pi pi-play" : "pi pi-sliders-h"}
            severity={isNew ? undefined : "secondary"}
            outlined={!isNew}
            onClick={() => actions.handle(ticket)}
          />
          <Button
            type="button"
            label="Selesaikan"
            icon="pi pi-check-circle"
            severity="success"
            outlined={isNew}
            onClick={() => actions.resolve(ticket)}
          />
        </>
      )}
      {actions.dialog}
    </>
  );
}
