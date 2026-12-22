"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "primereact/button";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { cancelReservationAction } from "@/server/actions/reservations";

export function CancelReservationButton({ id, code }: { id: string; code: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function cancel() {
    const ok = await confirm({
      header: "Batalkan Reservasi",
      message: `Batalkan reservasi ${code}? Kamarnya bisa dipesan orang lain.`,
      acceptLabel: "Ya, Batalkan",
      rejectLabel: "Tidak",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await cancelReservationAction(id);
      if (result.ok) toast.success(`Reservasi ${code} dibatalkan.`);
      else toast.error(result.error);
      router.refresh();
    });
  }

  return <Button type="button" label="Batalkan" icon="pi pi-times" severity="danger" size="small" outlined loading={pending} onClick={cancel} />;
}
