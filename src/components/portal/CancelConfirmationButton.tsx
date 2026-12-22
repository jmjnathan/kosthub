"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "primereact/button";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { formatRupiah } from "@/lib/utils/format";
import { cancelPaymentConfirmationAction } from "@/server/actions/portal-payments";

/** Tarik konfirmasi pembayaran yang belum diperiksa admin (mis. salah foto / nominal), lalu kirim ulang. */
export function CancelConfirmationButton({ paymentId, amount }: { paymentId: string; amount: number }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();

  async function cancel() {
    const ok = await confirm({
      header: "Batalkan Konfirmasi",
      message: `Batalkan konfirmasi pembayaran ${formatRupiah(amount)}? Foto bukti ikut dihapus, lalu konfirmasi baru bisa dikirim.`,
      acceptLabel: "Ya, Batalkan",
      rejectLabel: "Tidak",
      danger: true,
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await cancelPaymentConfirmationAction(paymentId);
      if (!result.ok) {
        toast.error(result.error);
        router.refresh();
        return;
      }
      toast.success("Konfirmasi pembayaran dibatalkan.");
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      label="Batalkan Konfirmasi"
      icon="pi pi-times"
      severity="danger"
      size="small"
      text
      loading={pending}
      onClick={cancel}
    />
  );
}
