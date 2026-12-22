"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { Message } from "primereact/message";
import { FormField } from "@/components/ui/FormField";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useToast } from "@/composables/useToast";
import { addMonthsIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { INVOICE_LIMITS } from "@/lib/validations/invoice";
import { generateInvoicesAction } from "@/server/actions/invoices";

const monthLabel = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

/**
 * Tombol di kanan judul halaman Tagihan: terbitkan tagihan sewa satu bulan untuk semua kontrak aktif.
 * `today` dari server ("YYYY-MM-DD", WIB) agar pilihan bulan sama di server & browser.
 */
export function GenerateInvoicesButton({ today }: { today: string }) {
  const router = useRouter();
  const toast = useToast();
  const thisMonth = today.slice(0, 7);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(thisMonth);
  const [publish, setPublish] = useState(true);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Bulan depan s.d. beberapa bulan ke belakang, terbaru di atas
  const monthOptions = useMemo(
    () =>
      Array.from({ length: INVOICE_LIMITS.generateMonthsBack + 2 }, (_, i) => {
        const value = addMonthsIso(`${thisMonth}-01`, 1 - i).slice(0, 7);
        const suffix = value === thisMonth ? " (bulan ini)" : i === 0 ? " (bulan depan)" : "";
        return { value, label: `${monthLabel(value)}${suffix}` };
      }),
    [thisMonth],
  );

  // Setiap kali dibuka mulai dari bawaan (bulan ini, langsung terbit), bukan sisa pilihan sebelumnya
  function openDialog() {
    setMonth(thisMonth);
    setPublish(true);
    setError(undefined);
    setOpen(true);
  }

  function close() {
    if (pending) return;
    setOpen(false);
    setError(undefined);
  }

  function submit() {
    setError(undefined);
    startTransition(async () => {
      const result = await generateInvoicesAction({ month, publish });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      const label = monthLabel(month);
      if (result.created > 0) {
        const done = publish ? "diterbitkan" : "disimpan sebagai draf";
        const skipped = result.alreadyBilled > 0 ? ` ${result.alreadyBilled} kontrak lain sudah ditagih sebelumnya.` : "";
        toast.success(`${result.created} tagihan sewa s.d. ${label} ${done}.${skipped}`);
      } else {
        toast.info(
          result.alreadyBilled > 0
            ? `Semua kontrak aktif sudah ditagih s.d. ${label}.`
            : `Tidak ada kontrak aktif yang perlu ditagih untuk ${label}.`,
        );
      }
      setOpen(false);
      router.refresh();
    });
  }

  const footer = (
    <div className="flex justify-content-end gap-2">
      <Button type="button" label="Batal" severity="secondary" outlined onClick={close} disabled={pending} />
      <Button
        type="button"
        label={publish ? "Terbitkan" : "Buat Draf"}
        icon="pi pi-check"
        onClick={submit}
        loading={pending}
      />
    </div>
  );

  return (
    <>
      <Button
        type="button"
        label="Tagihan Bulanan"
        icon="pi pi-calendar-plus"
        severity="secondary"
        outlined
        onClick={openDialog}
      />
      <Dialog
        visible={open}
        onHide={close}
        header="Terbitkan Tagihan Bulanan"
        footer={footer}
        style={{ width: "34rem" }}
        breakpoints={{ "640px": "95vw" }}
        draggable={false}
        modal
      >
        <div className="flex flex-column gap-3">
          <p className="m-0 text-600 line-height-3">
            Membuat tagihan sewa setiap kontrak aktif untuk periode yang jatuh tempo pada bulan terpilih. Periode yang
            terlewat setelah tagihan terakhir kontrak ikut dibuat, sedangkan periode yang sudah ditagih dilewati, jadi
            aman dijalankan ulang.
          </p>
          {error && <Message severity="error" text={error} className="w-full justify-content-start" />}
          <div className="grid">
            <FormField
              label="Bulan Jatuh Tempo"
              htmlFor="generateMonth"
              required
              hint="Periode sewa dimulai di bulan ini dan dibayar di muka."
              className="col-12"
            >
              <Dropdown
                inputId="generateMonth"
                value={month}
                options={monthOptions}
                onChange={(e) => setMonth(e.value)}
                className="w-full"
              />
            </FormField>
            <FormSwitch
              id="generatePublish"
              label="Terbitkan langsung"
              description={
                publish
                  ? "Penghuni langsung bisa melihat tagihan di portal."
                  : "Disimpan sebagai draf untuk diperiksa dulu; terbitkan satu per satu dari tabel."
              }
              checked={publish}
              onChange={setPublish}
            />
          </div>
          <small className="text-500">
            Nominal mengikuti sewa per bulan di kontrak. Jika jatuh tempo kontrak sudah lewat, jatuh tempo diisi hari ini.
          </small>
        </div>
      </Dialog>
    </>
  );
}
