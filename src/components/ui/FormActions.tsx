"use client";

import Link from "next/link";
import { Button } from "primereact/button";

type FormActionsProps = {
  /** Halaman tujuan tombol Batal (biasanya halaman daftar) */
  cancelHref: string;
  /** Mode Ubah → label "Simpan Perubahan" */
  isEdit?: boolean;
  pending?: boolean;
  /** Label tombol kirim selain Simpan, mis. "Kirim Konfirmasi" */
  submitLabel?: string;
  submitIcon?: string;
};

/** Baris tombol di kanan bawah form Tambah/Ubah: [Batal] [Simpan] */
export function FormActions({ cancelHref, isEdit, pending, submitLabel, submitIcon = "pi pi-check" }: FormActionsProps) {
  return (
    <div className="form-actions">
      <Link href={cancelHref} className="p-button p-component p-button-secondary p-button-outlined no-underline">
        Batal
      </Link>
      <Button
        type="submit"
        label={submitLabel ?? (isEdit ? "Simpan Perubahan" : "Simpan")}
        icon={submitIcon}
        loading={pending}
      />
    </div>
  );
}
