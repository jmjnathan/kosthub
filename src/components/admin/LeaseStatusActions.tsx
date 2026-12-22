"use client";

/**
 * Aksi status kontrak yang dipakai di tabel Kontrak dan halaman detail:
 *  - Aktifkan          : Menunggu → Aktif (konfirmasi singkat)
 *  - Akhiri / Batalkan : dialog berisi tanggal keluar, alasan, dan penyelesaian deposit
 *
 * const leaseActions = useLeaseStatusActions();
 * leaseActions.activate(lease); leaseActions.end(lease);
 * return <>{...}{leaseActions.dialog}</>;
 */

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { RadioButton } from "primereact/radiobutton";
import { DateInput } from "@/components/ui/DateInput";
import { FormField } from "@/components/ui/FormField";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { todayIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { endLeaseSchema, type EndLeaseValues } from "@/lib/validations/lease";
import { activateLeaseAction, endLeaseAction } from "@/server/actions/leases";
import type { LeaseActionTarget } from "@/server/queries/leases";
import type { FieldErrors } from "@/types/action";

export function useLeaseStatusActions() {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [endTarget, setEndTarget] = useState<LeaseActionTarget | null>(null);
  const [pending, startTransition] = useTransition();

  async function activate(lease: LeaseActionTarget) {
    const early = lease.startDate > todayIso() ? ` Tanggal mulai di kontrak: ${formatDate(lease.startDate)}.` : "";
    const ok = await confirm({
      header: "Aktifkan Kontrak",
      message: `Aktifkan kontrak ${lease.contractNumber}? ${lease.tenantName} dianggap sudah masuk dan kamar ${lease.roomCode} menjadi Terisi.${early}`,
      acceptLabel: "Aktifkan",
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await activateLeaseAction(lease.id);
      if (result.ok) {
        toast.success(`Kontrak ${lease.contractNumber} aktif.`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const dialog = (
    <EndLeaseDialog key={endTarget?.id ?? "closed"} lease={endTarget} onClose={() => setEndTarget(null)} />
  );

  return { activate, end: setEndTarget, dialog, pending };
}

// ----------------------------------------------------------------------------
//  Dialog Akhiri / Batalkan Kontrak
// ----------------------------------------------------------------------------

function EndLeaseDialog({ lease, onClose }: { lease: LeaseActionTarget | null; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const isPending = lease?.status === "PENDING";
  const depositHeld = lease?.deposit?.status === "HELD";
  const depositAmount = lease?.deposit?.amount ?? 0;

  const [values, setValues] = useState<EndLeaseValues>({
    outcome: isPending ? "TERMINATED" : "ENDED",
    moveOutDate: todayIso(),
    reason: "",
    settleDeposit: depositHeld,
    depositDeduction: null,
    depositNote: "",
  });
  const [errors, setErrors] = useState<FieldErrors<EndLeaseValues>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function set<K extends keyof EndLeaseValues>(key: K, value: EndLeaseValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const title = isPending ? "Batalkan Kontrak" : "Akhiri Kontrak";
  const refund = Math.max(depositAmount - (values.depositDeduction ?? 0), 0);

  function submit() {
    if (!lease) return;
    setFormError(undefined);
    const parsed = endLeaseSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }
    if (values.settleDeposit && (values.depositDeduction ?? 0) > depositAmount) {
      setErrors({ depositDeduction: "Potongan tidak boleh melebihi nominal deposit." });
      return;
    }

    startTransition(async () => {
      const result = await endLeaseAction(lease.id, values);
      if (result.ok) {
        toast.success(
          isPending ? `Kontrak ${lease.contractNumber} dibatalkan.` : `Kontrak ${lease.contractNumber} diakhiri.`,
        );
        onClose();
        router.refresh();
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error);
    });
  }

  const footer = (
    <div className="flex justify-content-end gap-2">
      <Button type="button" label="Batal" severity="secondary" outlined onClick={onClose} disabled={pending} />
      <Button type="button" label={title} icon="pi pi-check" severity="danger" onClick={submit} loading={pending} />
    </div>
  );

  return (
    <Dialog
      visible={!!lease}
      onHide={() => !pending && onClose()}
      header={lease ? `${title} ${lease.contractNumber}` : title}
      footer={footer}
      style={{ width: "34rem" }}
      breakpoints={{ "640px": "95vw" }}
      draggable={false}
      modal
    >
      {lease && (
        <div className="flex flex-column gap-3">
          <p className="m-0 text-600">
            {lease.tenantName} · Kamar {lease.roomCode} · {formatDate(lease.startDate)} – {formatDate(lease.endDate)}
          </p>

          {formError && <Message severity="error" text={formError} className="w-full justify-content-start" />}
          {lease.openInvoices > 0 && (
            <Message
              severity="warn"
              className="w-full justify-content-start"
              text={`Masih ada ${lease.openInvoices} tagihan belum lunas. Tagihan tetap tersimpan dan bisa ditagih setelah kontrak berakhir.`}
            />
          )}

          {!isPending && (
            <div className="flex flex-column gap-2" role="radiogroup" aria-label="Cara kontrak berakhir">
              {(
                [
                  ["ENDED", "Selesai", "Penghuni keluar sesuai kesepakatan."],
                  ["TERMINATED", "Diputus", "Kontrak dihentikan sebelum waktunya (pelanggaran, pindah mendadak, dll)."],
                ] as const
              ).map(([value, label, desc]) => (
                <label key={value} htmlFor={`outcome-${value}`} className="flex align-items-start gap-2 cursor-pointer">
                  <RadioButton
                    inputId={`outcome-${value}`}
                    name="outcome"
                    value={value}
                    checked={values.outcome === value}
                    onChange={() => set("outcome", value)}
                  />
                  <span>
                    <span className="block font-medium text-900">{label}</span>
                    <small className="text-500">{desc}</small>
                  </span>
                </label>
              ))}
            </div>
          )}

          <div className="grid">
            <FormField
              label={isPending ? "Tanggal Dibatalkan" : "Tanggal Keluar"}
              htmlFor="moveOutDate"
              required
              error={errors.moveOutDate}
              className="col-12"
            >
              <DateInput
                inputId="moveOutDate"
                value={values.moveOutDate}
                onChange={(v) => set("moveOutDate", v)}
                minDate={isPending ? undefined : lease.startDate}
                maxDate={todayIso()}
                invalid={!!errors.moveOutDate}
              />
            </FormField>
            <FormField
              label={values.outcome === "TERMINATED" ? "Alasan" : "Catatan"}
              htmlFor="reason"
              required={values.outcome === "TERMINATED"}
              error={errors.reason}
              className="col-12"
            >
              <InputTextarea
                id="reason"
                value={values.reason}
                onChange={(e) => set("reason", e.target.value)}
                rows={2}
                autoResize
                maxLength={500}
                invalid={!!errors.reason}
              />
            </FormField>
          </div>

          {lease.deposit && (
            <div className="border-top-1 surface-border pt-3">
              <div className="font-semibold text-900 mb-2">Deposit {formatRupiah(lease.deposit.amount)}</div>
              {depositHeld ? (
                <div className="grid">
                  <FormSwitch
                    id="settleDeposit"
                    label="Selesaikan deposit sekarang"
                    description="Matikan jika pengembalian deposit diurus nanti."
                    checked={values.settleDeposit}
                    onChange={(v) => set("settleDeposit", v)}
                  />
                  {values.settleDeposit && (
                    <>
                      <FormField
                        label="Potongan"
                        htmlFor="depositDeduction"
                        hint="Kerusakan, tunggakan, dll. Kosongkan jika dikembalikan penuh."
                        error={errors.depositDeduction}
                        className="col-12 md:col-6"
                      >
                        <InputNumber
                          inputId="depositDeduction"
                          value={values.depositDeduction}
                          onValueChange={(e) => set("depositDeduction", e.value ?? null)}
                          mode="currency"
                          currency="IDR"
                          locale="id-ID"
                          maxFractionDigits={0}
                          min={0}
                          max={lease.deposit.amount}
                          invalid={!!errors.depositDeduction}
                          className="w-full"
                          inputClassName="w-full"
                        />
                      </FormField>
                      <div className="col-12 md:col-6 flex flex-column justify-content-center">
                        <small className="text-500">Dikembalikan ke penghuni</small>
                        <span className="text-xl font-bold text-900">{formatRupiah(refund)}</span>
                      </div>
                      {(values.depositDeduction ?? 0) > 0 && (
                        <FormField
                          label="Keterangan Potongan"
                          htmlFor="depositNote"
                          required
                          error={errors.depositNote}
                          className="col-12"
                        >
                          <InputTextarea
                            id="depositNote"
                            value={values.depositNote}
                            onChange={(e) => set("depositNote", e.target.value)}
                            rows={2}
                            autoResize
                            maxLength={300}
                            invalid={!!errors.depositNote}
                          />
                        </FormField>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <small className="text-500">
                  {lease.deposit.status === "UNPAID" ? "Deposit belum dibayar penghuni." : "Deposit sudah diselesaikan."}
                </small>
              )}
            </div>
          )}

          <small className="text-500">
            Kamar {lease.roomCode} akan kembali berstatus Tersedia. Data kontrak tetap tersimpan sebagai riwayat.
          </small>
        </div>
      )}
    </Dialog>
  );
}
