"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { Tag } from "primereact/tag";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useResourceForm } from "@/composables/useResourceForm";
import { INVOICE_ITEM_TYPE, LEASE_STATUS } from "@/constants/status";
import { isValidIsoDate, leaseEndIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  INVOICE_ITEM_TYPES,
  INVOICE_LIMITS,
  emptyInvoiceItem,
  invoiceItemSchema,
  invoiceSchema,
  invoiceTotals,
  itemAmount,
  rentPrefill,
  type InvoiceFormValues,
  type InvoiceItemValues,
} from "@/lib/validations/invoice";
import { createInvoiceAction, updateInvoiceAction } from "@/server/actions/invoices";
import type { InvoiceLeaseOption } from "@/server/queries/invoices";
import type { FieldErrors } from "@/types/action";

const LIST_HREF = "/admin/tagihan";
const HALF = "col-12 md:col-6";
const ITEM_TYPE_OPTIONS = INVOICE_ITEM_TYPES.map((value) => ({ value, label: INVOICE_ITEM_TYPE[value] }));

const ITEM_PLACEHOLDER: Partial<Record<InvoiceItemValues["type"], string>> = {
  RENT: "Mis. Sewa kamar 102 Desember 2026",
  UTILITY: "Mis. Listrik token 50 kWh",
  SERVICE: "Mis. Laundry 5 kg",
  LATE_FEE: "Mis. Denda terlambat 3 hari",
  DISCOUNT: "Mis. Diskon pembayaran 6 bulan",
};

/** Baris kosong yang belum diisi apa pun (diganti saat isian sewa otomatis) */
const isBlankItem = (i: InvoiceItemValues) => !i.description.trim() && i.unitPrice === null;

type InvoiceFormProps = {
  /** Diisi saat mode Ubah */
  invoiceId?: string;
  initial: InvoiceFormValues;
  /** Sudah terbit: kontrak tidak bisa diganti & tidak bisa kembali menjadi draf */
  issued?: boolean;
  leases: InvoiceLeaseOption[];
  /** Halaman tujuan setelah simpan / Batal; default daftar tagihan */
  backHref?: string;
};

export function InvoiceForm({ invoiceId, initial, issued = false, leases, backHref = LIST_HREF }: InvoiceFormProps) {
  const isEdit = Boolean(invoiceId);
  const form = useResourceForm({
    initial,
    schema: invoiceSchema,
    submit: (values) => (invoiceId ? updateInvoiceAction(invoiceId, values) : createInvoiceAction(values)),
    successMessage: (data) =>
      isEdit ? "Tagihan diperbarui." : data.publish ? "Tagihan diterbitkan." : "Draf tagihan disimpan.",
    redirectTo: backHref,
  });
  const { values, set, errors } = form;

  // Periode & rincian yang sudah diatur admin tidak lagi ditimpa isian sewa otomatis saat kontrak diganti
  const touched = useRef(isEdit);

  // Setelah simpan gagal karena rincian, tandai setiap baris yang salah sampai diperbaiki
  const [checkItems, setCheckItems] = useState(false);
  useEffect(() => {
    if (errors.items) setCheckItems(true);
  }, [errors.items]);
  const itemErrors: FieldErrors<InvoiceItemValues>[] = checkItems
    ? values.items.map((item) => {
        const parsed = invoiceItemSchema.safeParse(item);
        return parsed.success ? {} : firstFieldErrors<keyof InvoiceItemValues & string>(parsed.error);
      })
    : [];
  const hasItemErrors = itemErrors.some((e) => Object.keys(e).length > 0);

  const lease = leases.find((l) => l.id === values.leaseId);
  const totals = invoiceTotals(values.items);
  // Mode Buat: tawarkan isian sewa periode berikutnya kontrak terpilih
  const next = !isEdit ? lease?.nextPeriod : null;

  // ---------- Rincian ----------
  function setItems(items: InvoiceItemValues[]) {
    touched.current = true;
    set("items", items);
  }
  const updateItem = (key: string, patch: Partial<InvoiceItemValues>) =>
    setItems(values.items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const addItem = () => setItems([...values.items, emptyInvoiceItem()]);
  const removeItem = (key: string) => setItems(values.items.filter((i) => i.key !== key));

  /** Isi periode sewa berikutnya kontrak: tanggal periode, jatuh tempo, dan baris sewa */
  function fillRent(target: InvoiceLeaseOption) {
    if (!target.nextPeriod) return;
    const rent = rentPrefill(target, target.nextPeriod, values.issueDate);
    set("periodStart", rent.periodStart);
    set("periodEnd", rent.periodEnd);
    set("dueDate", rent.dueDate);
    set("items", [rent.item, ...values.items.filter((i) => i.type !== "RENT" && !isBlankItem(i))]);
  }

  function changeLease(id: string) {
    set("leaseId", id);
    const target = leases.find((l) => l.id === id);
    if (target && !touched.current) fillRent(target);
  }

  function changePeriodStart(iso: string) {
    touched.current = true;
    set("periodStart", iso);
    // Usulkan akhir periode sebulan kemudian
    if (isValidIsoDate(iso) && !values.periodEnd) set("periodEnd", leaseEndIso(iso, 1));
  }

  const leaseHint = issued
    ? "Tagihan yang sudah terbit tidak bisa dipindah ke kontrak lain."
    : lease
      ? `${lease.tenantName} · Kamar ${lease.roomCode} · Sewa ${formatRupiah(lease.monthlyRent)}/bulan`
      : "Tagihan ditujukan ke penghuni kontrak ini. Kontrak yang sudah berakhir tetap bisa dipilih untuk tagihan susulan.";

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Kontrak & Penghuni">
        <FormField label="Kontrak" htmlFor="leaseId" required error={errors.leaseId} hint={leaseHint} className="col-12 lg:col-8">
          <Dropdown
            inputId="leaseId"
            value={values.leaseId || null}
            options={leases}
            optionLabel="contractNumber"
            optionValue="id"
            onChange={(e) => changeLease(e.value ?? "")}
            valueTemplate={(l: InvoiceLeaseOption | null, props) =>
              l ? (
                <span>
                  <span className="font-medium">{l.contractNumber}</span> · {l.tenantName} · Kamar {l.roomCode}
                </span>
              ) : (
                <span>{props.placeholder}</span>
              )
            }
            itemTemplate={(l: InvoiceLeaseOption) => (
              <div className="flex align-items-center justify-content-between gap-3 w-full">
                <span>
                  <span className="font-medium">{l.contractNumber}</span> · {l.tenantName}{" "}
                  <span className="text-500">· Kamar {l.roomCode}</span>
                </span>
                {l.status !== "ACTIVE" && <Tag value={LEASE_STATUS[l.status].label} severity={LEASE_STATUS[l.status].severity} rounded />}
              </div>
            )}
            filter
            filterBy="contractNumber,tenantName,roomCode"
            placeholder="Pilih kontrak"
            emptyMessage="Belum ada kontrak. Buat kontrak dulu di menu Kontrak."
            emptyFilterMessage="Kontrak tidak ditemukan"
            disabled={issued}
            invalid={!!errors.leaseId}
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Periode & Jatuh Tempo"
        description="Isi periode untuk tagihan sewa. Kosongkan untuk tagihan lain seperti perbaikan, denda, atau deposit."
      >
        {lease && next && values.periodStart !== next.start && (
          <div className="col-12">
            <div className="invoice-suggestion">
              <i className="pi pi-lightbulb text-primary" aria-hidden />
              <span className="flex-1">
                Sewa {lease.contractNumber} berikutnya yang belum ditagih:{" "}
                <span className="font-medium text-900">
                  {formatDate(next.start)} – {formatDate(next.end)}
                </span>
              </span>
              <Button type="button" label="Isi Sewa" icon="pi pi-bolt" size="small" outlined onClick={() => fillRent(lease)} />
            </div>
          </div>
        )}
        <FormField label="Tanggal Terbit" htmlFor="issueDate" required error={errors.issueDate} className={HALF}>
          <DateInput
            inputId="issueDate"
            value={values.issueDate}
            onChange={(v) => set("issueDate", v)}
            invalid={!!errors.issueDate}
          />
        </FormField>
        <FormField
          label="Jatuh Tempo"
          htmlFor="dueDate"
          required
          error={errors.dueDate}
          hint="Lewat tanggal ini tagihan tampil Terlambat."
          className={HALF}
        >
          <DateInput
            inputId="dueDate"
            value={values.dueDate}
            onChange={(v) => set("dueDate", v)}
            minDate={values.issueDate || undefined}
            invalid={!!errors.dueDate}
          />
        </FormField>
        <FormField label="Awal Periode" htmlFor="periodStart" error={errors.periodStart} className={HALF}>
          <DateInput
            inputId="periodStart"
            value={values.periodStart}
            onChange={changePeriodStart}
            invalid={!!errors.periodStart}
          />
        </FormField>
        <FormField label="Akhir Periode" htmlFor="periodEnd" error={errors.periodEnd} className={HALF}>
          <DateInput
            inputId="periodEnd"
            value={values.periodEnd}
            onChange={(v) => {
              touched.current = true;
              set("periodEnd", v);
            }}
            minDate={values.periodStart || undefined}
            invalid={!!errors.periodEnd}
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Rincian Tagihan"
        description="Diskon diisi nominal positif dan otomatis mengurangi total."
      >
        <div className="col-12">
          <div className="invoice-items__head" aria-hidden>
            <span>Jenis</span>
            <span>Keterangan</span>
            <span>Jumlah</span>
            <span>Harga Satuan</span>
            <span className="text-right">Subtotal</span>
            <span />
          </div>

          {values.items.map((item, index) => {
            const e = itemErrors[index] ?? {};
            const n = index + 1;
            return (
              <div key={item.key} className="invoice-item">
                <div className="invoice-item__type">
                  <span className="invoice-item__label">Jenis</span>
                  <Dropdown
                    value={item.type}
                    options={ITEM_TYPE_OPTIONS}
                    onChange={(ev) => updateItem(item.key, { type: ev.value })}
                    aria-label={`Jenis baris ${n}`}
                    invalid={!!e.type}
                  />
                </div>
                <div className="invoice-item__desc">
                  <span className="invoice-item__label">Keterangan</span>
                  <InputText
                    value={item.description}
                    onChange={(ev) => updateItem(item.key, { description: ev.target.value })}
                    placeholder={ITEM_PLACEHOLDER[item.type] ?? "Keterangan"}
                    maxLength={150}
                    aria-label={`Keterangan baris ${n}`}
                    invalid={!!e.description}
                  />
                </div>
                <div className="invoice-item__qty">
                  <span className="invoice-item__label">Jumlah</span>
                  <InputNumber
                    value={item.quantity}
                    onValueChange={(ev) => updateItem(item.key, { quantity: ev.value ?? null })}
                    min={1}
                    max={INVOICE_LIMITS.maxQuantity}
                    useGrouping={false}
                    aria-label={`Jumlah baris ${n}`}
                    invalid={!!e.quantity}
                  />
                </div>
                <div className="invoice-item__price">
                  <span className="invoice-item__label">Harga Satuan</span>
                  <InputNumber
                    value={item.unitPrice}
                    onValueChange={(ev) => updateItem(item.key, { unitPrice: ev.value ?? null })}
                    mode="currency"
                    currency="IDR"
                    locale="id-ID"
                    maxFractionDigits={0}
                    min={0}
                    aria-label={`Harga satuan baris ${n}`}
                    invalid={!!e.unitPrice}
                  />
                </div>
                <div className="invoice-item__amount">
                  <span className="invoice-item__label">Subtotal</span>
                  <span className={item.type === "DISCOUNT" ? "text-green-600" : undefined}>
                    {formatRupiah(itemAmount(item))}
                  </span>
                </div>
                <div className="invoice-item__remove">
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    rounded
                    text
                    severity="danger"
                    aria-label={`Hapus baris ${n}`}
                    onClick={() => removeItem(item.key)}
                    disabled={values.items.length === 1}
                  />
                </div>
                {Object.keys(e).length > 0 && (
                  <small className="p-error invoice-item__error" role="alert">
                    {Object.values(e)[0]}
                  </small>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap align-items-start justify-content-between gap-3 mt-3">
            <div className="flex flex-column gap-2">
              <Button
                type="button"
                label="Tambah Rincian"
                icon="pi pi-plus"
                outlined
                size="small"
                onClick={addItem}
                disabled={values.items.length >= INVOICE_LIMITS.maxItems}
              />
              {errors.items && !hasItemErrors && (
                <small className="p-error" role="alert">
                  {errors.items}
                </small>
              )}
            </div>

            <dl className="invoice-totals">
              <dt>Subtotal</dt>
              <dd>{formatRupiah(totals.subtotal)}</dd>
              {totals.lateFee > 0 && (
                <>
                  <dt>Denda</dt>
                  <dd>{formatRupiah(totals.lateFee)}</dd>
                </>
              )}
              {totals.discount > 0 && (
                <>
                  <dt>Diskon</dt>
                  <dd className="text-green-600">−{formatRupiah(totals.discount)}</dd>
                </>
              )}
              <dt className="invoice-totals__grand">Total Tagihan</dt>
              <dd className="invoice-totals__grand">{formatRupiah(totals.total)}</dd>
            </dl>
          </div>
        </div>
      </FormSection>

      <FormSection title="Catatan & Penerbitan">
        <FormField
          label="Catatan"
          htmlFor="notes"
          hint="Tampil di tagihan penghuni, mis. nomor rekening atau keterangan tambahan."
          error={errors.notes}
          className="col-12"
        >
          <InputTextarea
            id="notes"
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            autoResize
            maxLength={1000}
            invalid={!!errors.notes}
          />
        </FormField>
        {issued ? (
          <div className="col-12">
            <small className="text-500">
              Tagihan ini sudah terbit; perubahan langsung terlihat oleh penghuni di portal.
            </small>
          </div>
        ) : (
          <FormSwitch
            id="publish"
            label="Terbitkan sekarang"
            description={
              values.publish
                ? "Penghuni langsung bisa melihat tagihan ini di portal."
                : "Disimpan sebagai draf: belum terlihat oleh penghuni sampai diterbitkan."
            }
            checked={values.publish}
            onChange={(v) => set("publish", v)}
          />
        )}
      </FormSection>

      <FormActions cancelHref={backHref} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
