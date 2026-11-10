"use client";

import { Button } from "primereact/button";

type RowActionsProps = {
  onEdit?: () => void;
  onDelete?: () => void;
  editLabel?: string;
  deleteLabel?: string;
  disabled?: boolean;
};

/** Tombol ikon Ubah (biru) & Hapus (merah) untuk kolom "Aksi" di tabel. */
export function RowActions({
  onEdit,
  onDelete,
  editLabel = "Ubah",
  deleteLabel = "Hapus",
  disabled = false,
}: RowActionsProps) {
  return (
    <div className="flex gap-2">
      {onEdit && (
        <Button
          type="button"
          icon="pi pi-pencil"
          className="btn-soft btn-soft--info"
          onClick={onEdit}
          aria-label={editLabel}
          tooltip={editLabel}
          tooltipOptions={{ position: "top" }}
          disabled={disabled}
        />
      )}
      {onDelete && (
        <Button
          type="button"
          icon="pi pi-trash"
          className="btn-soft btn-soft--danger"
          onClick={onDelete}
          aria-label={deleteLabel}
          tooltip={deleteLabel}
          tooltipOptions={{ position: "top" }}
          disabled={disabled}
        />
      )}
    </div>
  );
}
