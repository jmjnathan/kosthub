"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "primereact/button";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { cancelSurveyAction } from "@/server/actions/surveys";

export function CancelSurveyButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function cancel() {
    const ok = await confirm({
      header: "Batalkan Janji Survey",
      message: `Batalkan kunjungan ${label}?`,
      acceptLabel: "Ya, Batalkan",
      rejectLabel: "Tidak",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await cancelSurveyAction(id);
      if (result.ok) toast.success("Janji survey dibatalkan.");
      else toast.error(result.error);
      router.refresh();
    });
  }

  return <Button type="button" label="Batalkan" icon="pi pi-times" severity="danger" size="small" outlined loading={pending} onClick={cancel} />;
}
