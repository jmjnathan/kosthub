"use client";

import Link from "next/link";
import { Button } from "primereact/button";
import { leaseHref, useReservationActions } from "@/components/admin/ReservationStatusActions";
import type { ReservationActionTarget } from "@/server/queries/reservations";

/** Tombol di kanan judul: Menunggu → Tolak · Setujui; Disetujui → Batalkan · Buat Kontrak */
export function ReservationDetailActions({ reservation }: { reservation: ReservationActionTarget }) {
  const actions = useReservationActions();
  const waiting = reservation.status === "PENDING";
  if (!waiting && reservation.status !== "APPROVED") return null;

  return (
    <>
      <Button
        type="button"
        label={waiting ? "Tolak" : "Batalkan"}
        icon="pi pi-times-circle"
        severity="danger"
        outlined
        onClick={() => actions.decline(reservation)}
      />
      {waiting ? (
        <Button type="button" label="Setujui" icon="pi pi-check-circle" severity="success" onClick={() => actions.approve(reservation)} />
      ) : (
        <Link href={leaseHref(reservation)} className="p-button p-component no-underline">
          <i className="pi pi-file-edit mr-2" aria-hidden />
          Buat Kontrak
        </Link>
      )}
      {actions.dialog}
    </>
  );
}
