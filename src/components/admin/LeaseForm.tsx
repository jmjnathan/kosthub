"use client";

import Link from "next/link";
import { useRef } from "react";
import { Dropdown } from "primereact/dropdown";
import { InputNumber, type InputNumberProps } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { RadioButton } from "primereact/radiobutton";
import { Tag } from "primereact/tag";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useResourceForm } from "@/composables/useResourceForm";
import { LATE_FEE_TYPE, OCCUPANT_GENDER } from "@/constants/status";
import { isValidIsoDate, leaseEndIso, todayIso } from "@/lib/utils/date";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import {
  LATE_FEE_TYPES,
  LEASE_LIMITS,
  LEASE_TERMS,
  LEASE_TERM_LABEL,
  leaseSchema,
  type LateFeeTypeValue,
  type LeaseFormValues,
  type LeaseTerm,
} from "@/lib/validations/lease";
import { createLeaseAction, updateLeaseAction } from "@/server/actions/leases";
import type { LeaseRoomOption, LeaseTenantOption } from "@/server/queries/leases";

const LIST_HREF = "/admin/kontrak";
const HALF = "col-12 md:col-6";
const LATE_FEE_OPTIONS = LATE_FEE_TYPES.map((value) => ({ value, label: LATE_FEE_TYPE[value] }));

const TERM_DESCRIPTION: Record<LeaseTerm, string> = {
  MONTHLY: "Untuk penghuni yang minta sewa per bulan. Berlaku sebulan, diperpanjang sebulan setiap kali sewa dibayar.",
  FIXED: "Mis. 6 atau 12 bulan. Membayar sewa tidak menambah masa kontrak.",
};

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });

/** Props InputNumber rupiah yang seragam */
const rupiah: Partial<InputNumberProps> = {
  mode: "currency",
  currency: "IDR",
  locale: "id-ID",
  maxFractionDigits: 0,
  min: 0,
};

type LeaseFormProps = {
  /** Diisi saat mode Ubah */
  leaseId?: string;
  initial: LeaseFormValues;
  /** Kontrak aktif: penghuni, kamar, dan tanggal mulai tidak bisa diganti */
  partiesLocked?: boolean;
  /** Deposit sudah diselesaikan: tidak bisa diubah */
  depositLocked?: boolean;
  tenants: LeaseTenantOption[];
  rooms: LeaseRoomOption[];
  /** Halaman tujuan setelah simpan / Batal; default daftar kontrak */
  backHref?: string;
};

export function LeaseForm({
  leaseId,
  initial,
  partiesLocked = false,
  depositLocked = false,
  tenants,
  rooms,
  backHref = LIST_HREF,
}: LeaseFormProps) {
  const isEdit = Boolean(leaseId);
  const form = useResourceForm({
    initial,
    schema: leaseSchema,
    submit: (values) => (leaseId ? updateLeaseAction(leaseId, values) : createLeaseAction(values)),
    successMessage: () => (isEdit ? "Kontrak diperbarui." : "Kontrak dibuat."),
    redirectTo: backHref,
  });
  const { values, set, errors } = form;

  // Isian yang sudah diubah admin tidak lagi diisi otomatis dari kamar / tanggal mulai
  const touched = useRef({ billingDay: isEdit, deposit: isEdit });

  const room = rooms.find((r) => r.id === values.roomId);
  const tenant = tenants.find((t) => t.id === values.tenantId);
  const genderMismatch =
    room && tenant?.gender && room.occupantGender !== "MIXED" && room.occupantGender !== tenant.gender;

  const validStart = isValidIsoDate(values.startDate);
  const endIso = validStart && values.durationMonths ? leaseEndIso(values.startDate, values.durationMonths) : null;
  const startsLater = validStart && values.startDate > todayIso();

  function changeRoom(id: string) {
    set("roomId", id);
    const next = rooms.find((r) => r.id === id);
    if (!next) return;
    set("monthlyRent", next.price);
    if (!touched.current.deposit) set("depositAmount", next.price);
  }

  function changeStart(iso: string) {
    set("startDate", iso);
    if (!touched.current.billingDay && isValidIsoDate(iso)) {
      set("billingDay", Math.min(Number(iso.slice(8, 10)), LEASE_LIMITS.billingDayMax));
    }
  }

  function changeTerm(term: LeaseTerm) {
    set("term", term);
    // Bulanan selalu 1 bulan; pindah ke durasi tetap → usulkan 12 bulan
    if (term === "MONTHLY") set("durationMonths", 1);
    else if ((values.durationMonths ?? 1) <= 1) set("durationMonths", 12);
  }

  function changeLateFeeType(type: LateFeeTypeValue) {
    set("lateFeeType", type);
    if (type === "FIXED") set("lateFeeMax", null); // denda sekali tidak butuh batas
  }

  const lockedHint = "Tidak bisa diganti setelah kontrak aktif. Untuk pindah kamar, akhiri kontrak ini lalu buat kontrak baru.";

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Penghuni & Kamar">
        <FormField
          label="Penghuni"
          htmlFor="tenantId"
          required
          error={errors.tenantId}
          className={HALF}
          hint={
            partiesLocked
              ? lockedHint
              : tenant?.isGuest
                ? "Akun tamu ini otomatis menjadi Penghuni saat kontrak disimpan."
                : undefined
          }
        >
          <Dropdown
            inputId="tenantId"
            value={values.tenantId || null}
            options={tenants}
            optionLabel="name"
            optionValue="id"
            onChange={(e) => set("tenantId", e.value ?? "")}
            itemTemplate={(t: LeaseTenantOption) => (
              <div className="flex align-items-center justify-content-between gap-2 w-full">
                <span>
                  {t.name} <span className="text-500">@{t.username}</span>
                </span>
                {t.isGuest && <Tag value="Akun tamu" severity="secondary" rounded />}
              </div>
            )}
            filter
            filterBy="name,username"
            placeholder="Pilih penghuni"
            emptyMessage="Tidak ada penghuni tanpa kontrak berjalan."
            emptyFilterMessage="Penghuni tidak ditemukan"
            disabled={partiesLocked}
            invalid={!!errors.tenantId}
          />
          {!partiesLocked && !errors.tenantId && (
            <small className="text-500">
              Belum terdaftar?{" "}
              <Link href="/admin/penghuni/baru" className="font-medium">
                Tambah penghuni baru
              </Link>
            </small>
          )}
        </FormField>

        <FormField
          label="Kamar"
          htmlFor="roomId"
          required
          error={errors.roomId ?? (genderMismatch ? `Kamar ini khusus ${OCCUPANT_GENDER[room.occupantGender].toLowerCase()}.` : undefined)}
          className={HALF}
          hint={
            partiesLocked
              ? lockedHint
              : room
                ? `${room.typeName} · Lantai ${room.floor} · ${OCCUPANT_GENDER[room.occupantGender]} · ${formatRupiah(room.price)}/bulan`
                : "Hanya kamar yang belum dipakai kontrak lain dan tidak sedang diperbaiki."
          }
        >
          <Dropdown
            inputId="roomId"
            value={values.roomId || null}
            options={rooms}
            optionLabel="code"
            optionValue="id"
            onChange={(e) => changeRoom(e.value ?? "")}
            itemTemplate={(r: LeaseRoomOption) => (
              <div className="flex align-items-center justify-content-between gap-3 w-full">
                <span>
                  <span className="font-medium">{r.code}</span> <span className="text-500">· {r.typeName}</span>
                </span>
                <span className="text-500 text-sm">
                  {r.occupantGender !== "MIXED" && `${OCCUPANT_GENDER[r.occupantGender]} · `}
                  {formatRupiah(r.price)}
                </span>
              </div>
            )}
            filter
            filterBy="code,typeName"
            placeholder="Pilih kamar"
            emptyMessage="Tidak ada kamar yang tersedia."
            emptyFilterMessage="Kamar tidak ditemukan"
            disabled={partiesLocked}
            invalid={!!errors.roomId || !!genderMismatch}
          />
        </FormField>
      </FormSection>

      <FormSection title="Masa Sewa">
        <div className="col-12">
          <span className="block font-medium text-900 mb-2">
            Jenis Kontrak<span className="text-red-500 ml-1">*</span>
          </span>
          <div className="grid" role="radiogroup" aria-label="Jenis kontrak">
            {LEASE_TERMS.map((term) => (
              <div key={term} className={HALF}>
                <label
                  htmlFor={`term-${term}`}
                  className={`term-option ${values.term === term ? "term-option--active" : ""}`}
                >
                  <RadioButton
                    inputId={`term-${term}`}
                    name="term"
                    value={term}
                    checked={values.term === term}
                    onChange={() => changeTerm(term)}
                  />
                  <span>
                    <span className="block font-medium text-900">{LEASE_TERM_LABEL[term]}</span>
                    <small className="text-500">{TERM_DESCRIPTION[term]}</small>
                  </span>
                </label>
              </div>
            ))}
          </div>
        </div>
        <FormField
          label="Tanggal Mulai"
          htmlFor="startDate"
          required
          error={errors.startDate}
          className={HALF}
          hint={
            partiesLocked
              ? "Tanggal mulai kontrak aktif tidak bisa diubah."
              : !validStart
                ? "Tanggal penghuni mulai menempati kamar."
                : startsLater
                  ? "Status Menunggu (kamar Dipesan) sampai diaktifkan saat penghuni masuk."
                  : isEdit
                    ? "Kontrak tetap Menunggu sampai diaktifkan dari menu Aktifkan."
                    : "Kontrak langsung Aktif dan kamar menjadi Terisi."
          }
        >
          <DateInput
            inputId="startDate"
            value={values.startDate}
            onChange={changeStart}
            disabled={partiesLocked}
            invalid={!!errors.startDate}
          />
        </FormField>
        {values.term === "FIXED" ? (
          <FormField
            label="Durasi"
            htmlFor="durationMonths"
            required
            error={errors.durationMonths}
            className={HALF}
            hint={endIso ? `Berakhir ${longDate(endIso)}. Untuk memperpanjang, ubah durasi ini.` : undefined}
          >
            <InputNumber
              inputId="durationMonths"
              value={values.durationMonths}
              onValueChange={(e) => set("durationMonths", e.value ?? null)}
              min={1}
              max={LEASE_LIMITS.durationMax}
              suffix=" bulan"
              showButtons
              useGrouping={false}
              invalid={!!errors.durationMonths}
            />
          </FormField>
        ) : (
          <div className={`${HALF} flex flex-column gap-2`}>
            <span className="font-medium text-900">Berlaku Sampai</span>
            <span className="monthly-validity">
              {isEdit
                ? "Mengikuti pembayaran sewa"
                : endIso
                  ? longDate(endIso)
                  : "—"}
            </span>
            <small className="text-500">Maju sebulan setiap kali sewa bulan berikutnya dibayar.</small>
          </div>
        )}
      </FormSection>

      <FormSection title="Biaya & Jatuh Tempo" description="Sewa dikunci di kontrak: perubahan harga kamar tidak memengaruhi kontrak ini.">
        <FormField
          label="Sewa per Bulan"
          htmlFor="monthlyRent"
          required
          error={errors.monthlyRent}
          className={HALF}
          hint={room && values.monthlyRent !== room.price ? `Harga kamar saat ini ${formatRupiah(room.price)}` : undefined}
        >
          <InputNumber
            inputId="monthlyRent"
            value={values.monthlyRent}
            onValueChange={(e) => set("monthlyRent", e.value ?? null)}
            {...rupiah}
            invalid={!!errors.monthlyRent}
          />
        </FormField>
        <FormField
          label="Jatuh Tempo Setiap Tanggal"
          htmlFor="billingDay"
          required
          error={errors.billingDay}
          className={HALF}
          hint={`Tanggal 1–${LEASE_LIMITS.billingDayMax} setiap bulan.`}
        >
          <InputNumber
            inputId="billingDay"
            value={values.billingDay}
            onValueChange={(e) => {
              touched.current.billingDay = true;
              set("billingDay", e.value ?? null);
            }}
            min={1}
            max={LEASE_LIMITS.billingDayMax}
            useGrouping={false}
            invalid={!!errors.billingDay}
          />
        </FormField>
        <FormField
          label="Masa Tenggang"
          htmlFor="gracePeriodDays"
          required
          error={errors.gracePeriodDays}
          className={HALF}
          hint="Jumlah hari setelah jatuh tempo sebelum denda berlaku."
        >
          <InputNumber
            inputId="gracePeriodDays"
            value={values.gracePeriodDays}
            onValueChange={(e) => set("gracePeriodDays", e.value ?? null)}
            min={0}
            max={LEASE_LIMITS.graceMax}
            suffix=" hari"
            useGrouping={false}
            invalid={!!errors.gracePeriodDays}
          />
        </FormField>
        <FormField label="Jenis Denda" htmlFor="lateFeeType" required error={errors.lateFeeType} className={HALF}>
          <Dropdown
            inputId="lateFeeType"
            value={values.lateFeeType}
            options={LATE_FEE_OPTIONS}
            onChange={(e) => changeLateFeeType(e.value)}
            invalid={!!errors.lateFeeType}
          />
        </FormField>
        <FormField
          label={values.lateFeeType === "PERCENTAGE" ? "Persentase Denda" : "Nominal Denda"}
          htmlFor="lateFeeAmount"
          error={errors.lateFeeAmount}
          className={HALF}
          hint="Kosongkan jika tanpa denda."
        >
          {values.lateFeeType === "PERCENTAGE" ? (
            <InputNumber
              key="percent"
              inputId="lateFeeAmount"
              value={values.lateFeeAmount}
              onValueChange={(e) => set("lateFeeAmount", e.value ?? null)}
              min={0}
              max={100}
              suffix=" %"
              useGrouping={false}
              invalid={!!errors.lateFeeAmount}
            />
          ) : (
            <InputNumber
              key="rupiah"
              inputId="lateFeeAmount"
              value={values.lateFeeAmount}
              onValueChange={(e) => set("lateFeeAmount", e.value ?? null)}
              {...rupiah}
              invalid={!!errors.lateFeeAmount}
            />
          )}
        </FormField>
        {values.lateFeeType !== "FIXED" && (
          <FormField
            label="Batas Maksimum Denda"
            htmlFor="lateFeeMax"
            error={errors.lateFeeMax}
            className={HALF}
            hint="Per tagihan. Kosongkan jika tanpa batas."
          >
            <InputNumber
              inputId="lateFeeMax"
              value={values.lateFeeMax}
              onValueChange={(e) => set("lateFeeMax", e.value ?? null)}
              {...rupiah}
              invalid={!!errors.lateFeeMax}
            />
          </FormField>
        )}
      </FormSection>

      <FormSection
        title="Deposit"
        description={
          depositLocked
            ? "Deposit kontrak ini sudah diselesaikan (dikembalikan/hangus), jadi tidak bisa diubah."
            : "Uang jaminan yang dikembalikan saat penghuni keluar, setelah dipotong kerusakan bila ada."
        }
      >
        <FormField
          label="Nominal Deposit"
          htmlFor="depositAmount"
          error={errors.depositAmount}
          className={HALF}
          hint="Umumnya sebesar 1 bulan sewa. Kosongkan jika tanpa deposit."
        >
          <InputNumber
            inputId="depositAmount"
            value={values.depositAmount}
            onValueChange={(e) => {
              touched.current.deposit = true;
              set("depositAmount", e.value ?? null);
            }}
            {...rupiah}
            disabled={depositLocked}
            invalid={!!errors.depositAmount}
          />
        </FormField>
        <FormSwitch
          id="depositReceived"
          label="Deposit sudah diterima"
          description="Deposit dipegang pengelola sampai kontrak berakhir."
          checked={values.depositReceived}
          onChange={(v) => set("depositReceived", v)}
          disabled={depositLocked}
          className={`${HALF} flex align-items-center`}
        />
      </FormSection>

      <FormSection title="Catatan">
        <FormField label="Catatan Kontrak" htmlFor="notes" hint="Kesepakatan khusus, mis. boleh membawa kulkas sendiri." error={errors.notes} className="col-12">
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
      </FormSection>

      <FormActions cancelHref={backHref} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
