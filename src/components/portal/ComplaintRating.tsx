"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Rating } from "primereact/rating";
import { useToast } from "@/composables/useToast";
import { rateComplaintAction } from "@/server/actions/complaints";

/** Penilaian 1–5 bintang setelah komplain selesai; yang sudah dinilai hanya ditampilkan */
export function ComplaintRating({ complaintId, rating }: { complaintId: string; rating: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState<number | null>(rating);
  const [pending, startTransition] = useTransition();
  const rated = rating !== null;

  function submit() {
    if (!value) return;
    startTransition(async () => {
      const result = await rateComplaintAction(complaintId, value);
      if (result.ok) toast.success("Terima kasih atas penilaiannya.");
      else toast.error(result.error);
      router.refresh();
    });
  }

  return (
    <div className="flex align-items-center flex-wrap gap-3">
      <Rating
        value={value ?? undefined}
        onChange={(e) => setValue(e.value ?? null)}
        cancel={false}
        readOnly={rated}
        disabled={pending}
      />
      {!rated && <Button type="button" label="Kirim Penilaian" size="small" onClick={submit} disabled={!value} loading={pending} />}
    </div>
  );
}
