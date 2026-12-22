"use client";

import Link from "next/link";
import { Button } from "primereact/button";
import { useLeaseStatusActions } from "@/components/admin/LeaseStatusActions";
import type { LeaseActionTarget } from "@/server/queries/leases";

/** Tombol di kanan judul halaman Detail Kontrak (maks. 3): Ubah + Aktifkan/Batalkan atau Akhiri */
export function LeaseDetailActions({ lease }: { lease: LeaseActionTarget }) {
  const actions = useLeaseStatusActions();
  if (lease.status !== "PENDING" && lease.status !== "ACTIVE") return null;

  return (
    <>
      <Link
        href={`/admin/kontrak/${lease.id}/edit?kembali=detail`}
        className="p-button p-component p-button-secondary p-button-outlined no-underline"
      >
        <i className="pi pi-pencil mr-2" aria-hidden />
        Ubah
      </Link>
      {lease.status === "PENDING" ? (
        <>
          <Button
            type="button"
            label="Batalkan"
            icon="pi pi-times-circle"
            severity="danger"
            outlined
            onClick={() => actions.end(lease)}
            disabled={actions.pending}
          />
          <Button
            type="button"
            label="Aktifkan"
            icon="pi pi-play"
            onClick={() => actions.activate(lease)}
            loading={actions.pending}
          />
        </>
      ) : (
        <Button
          type="button"
          label="Akhiri Kontrak"
          icon="pi pi-sign-out"
          severity="danger"
          outlined
          onClick={() => actions.end(lease)}
        />
      )}
      {actions.dialog}
    </>
  );
}
