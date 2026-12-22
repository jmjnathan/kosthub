"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "primereact/button";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { cancelComplaintAction } from "@/server/actions/complaints";

/** Tarik komplain yang belum ditanggapi pengelola */
export function CancelComplaintButton({ complaintId, ticketNumber }: { complaintId: string; ticketNumber: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function cancel() {
    const ok = await confirm({
      header: "Batalkan Komplain",
      message: `Batalkan komplain ${ticketNumber}? Isi dan fotonya ikut dihapus.`,
      acceptLabel: "Ya, Batalkan",
      rejectLabel: "Tidak",
      danger: true,
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await cancelComplaintAction(complaintId);
      if (!result.ok) {
        toast.error(result.error);
        router.refresh();
        return;
      }
      toast.success(`Komplain ${ticketNumber} dibatalkan.`);
      router.push("/portal/komplain");
    });
  }

  return (
    <Button type="button" label="Batalkan" icon="pi pi-times" severity="danger" outlined loading={pending} onClick={cancel} />
  );
}
