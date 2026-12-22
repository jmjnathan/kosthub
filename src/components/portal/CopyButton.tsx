"use client";

import { Button } from "primereact/button";
import { useToast } from "@/composables/useToast";

/** Tombol kecil "Salin" untuk nomor rekening / nominal transfer */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} disalin.`, "Disalin");
    } catch {
      toast.error(`${label} tidak bisa disalin otomatis. Salin manual: ${value}`);
    }
  }

  return (
    <Button
      type="button"
      icon="pi pi-copy"
      label="Salin"
      size="small"
      text
      onClick={copy}
      aria-label={`Salin ${label.toLowerCase()}`}
      className="flex-shrink-0"
    />
  );
}
