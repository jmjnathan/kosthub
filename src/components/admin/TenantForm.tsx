"use client";

import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { DateInput } from "@/components/ui/DateInput";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useResourceForm } from "@/composables/useResourceForm";
import { GENDER } from "@/constants/status";
import { todayIso } from "@/lib/utils/date";
import {
  PASSWORD_MIN,
  tenantCreateSchema,
  tenantUpdateSchema,
  type TenantFormValues,
} from "@/lib/validations/tenant";
import { createTenantAction, updateTenantAction } from "@/server/actions/tenants";

const LIST_HREF = "/admin/penghuni";
const GENDER_OPTIONS = Object.entries(GENDER).map(([value, label]) => ({ value, label }));
const HALF = "col-12 md:col-6";

type TenantFormProps = {
  /** Diisi saat mode Ubah */
  id?: string;
  initial: TenantFormValues;
  /** Halaman tujuan setelah simpan / Batal; default daftar penghuni */
  backHref?: string;
};

export function TenantForm({ id, initial, backHref = LIST_HREF }: TenantFormProps) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: isEdit ? tenantUpdateSchema : tenantCreateSchema,
    submit: (values) => (id ? updateTenantAction(id, values) : createTenantAction(values)),
    successMessage: (data) => (isEdit ? `Data ${data.name} diperbarui.` : `Penghuni ${data.name} ditambahkan.`),
    redirectTo: backHref,
  });
  const { values, set, errors } = form;

  /** Isian teks biasa: <InputText> + FormField */
  function textField(key: keyof TenantFormValues & string, label: string, opts: { required?: boolean; hint?: string; maxLength: number; className?: string; type?: string; autoComplete?: string; inputMode?: "tel" | "numeric" | "email" }) {
    return (
      <FormField
        label={label}
        htmlFor={key}
        required={opts.required}
        hint={opts.hint}
        error={errors[key]}
        className={opts.className ?? HALF}
      >
        <InputText
          id={key}
          type={opts.type}
          value={values[key] as string}
          onChange={(e) => set(key, e.target.value)}
          invalid={!!errors[key]}
          maxLength={opts.maxLength}
          autoComplete={opts.autoComplete ?? "off"}
          inputMode={opts.inputMode}
        />
      </FormField>
    );
  }

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Akun Penghuni" description="Dipakai penghuni untuk login ke Portal Penghuni.">
        {textField("name", "Nama Lengkap", { required: true, maxLength: 80, hint: "Sesuai KTP" })}
        {textField("phone", "No. HP / WhatsApp", {
          required: true,
          maxLength: 20,
          hint: "Contoh: 081234567890",
          type: "tel",
          inputMode: "tel",
        })}
        {textField("email", "Email", {
          required: true,
          maxLength: 120,
          hint: "Untuk pemberitahuan tagihan",
          type: "email",
          inputMode: "email",
        })}
        {textField("username", "Username", {
          required: true,
          maxLength: 30,
          hint: "3–30 karakter: huruf kecil, angka, titik, atau garis bawah",
        })}
        <FormField
          label={isEdit ? "Kata Sandi Baru" : "Kata Sandi Awal"}
          htmlFor="password"
          required={!isEdit}
          hint={
            isEdit
              ? "Kosongkan jika tidak ingin mengganti kata sandi penghuni."
              : `Minimal ${PASSWORD_MIN} karakter. Berikan ke penghuni untuk login pertama.`
          }
          error={errors.password}
          className={HALF}
        >
          <PasswordInput
            id="password"
            name="password"
            value={values.password}
            onChange={(e) => set("password", e.target.value)}
            invalid={!!errors.password}
            autoComplete="new-password"
          />
        </FormField>
        <FormSwitch
          id="isActive"
          label="Akun aktif"
          description="Akun nonaktif tidak bisa login ke Portal Penghuni. Data kontrak & tagihan tetap tersimpan."
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
          className={`${HALF} flex align-items-center`}
        />
      </FormSection>

      <FormSection title="Data Diri" description="Opsional, tapi sebaiknya dilengkapi sebelum kontrak ditandatangani.">
        {textField("nik", "NIK", { maxLength: 16, hint: "16 digit sesuai KTP", inputMode: "numeric" })}
        <FormField label="Jenis Kelamin" htmlFor="gender" error={errors.gender} className={HALF}
          hint="Dipakai untuk mencocokkan kamar putra/putri saat membuat kontrak."
        >
          <Dropdown
            inputId="gender"
            value={values.gender}
            options={GENDER_OPTIONS}
            onChange={(e) => set("gender", e.value ?? null)}
            placeholder="Pilih jenis kelamin"
            showClear
            invalid={!!errors.gender}
          />
        </FormField>
        {textField("birthPlace", "Tempat Lahir", { maxLength: 60 })}
        <FormField label="Tanggal Lahir" htmlFor="birthDate" error={errors.birthDate} className={HALF}>
          <DateInput
            inputId="birthDate"
            value={values.birthDate}
            onChange={(v) => set("birthDate", v)}
            maxDate={todayIso()}
            invalid={!!errors.birthDate}
          />
        </FormField>
        {textField("occupation", "Pekerjaan", { maxLength: 60, hint: "Contoh: Mahasiswa, Karyawan swasta" })}
        {textField("institution", "Kampus / Kantor", { maxLength: 100 })}
        <FormField label="Alamat Asal" htmlFor="originAddress" error={errors.originAddress} className="col-12">
          <InputTextarea
            id="originAddress"
            value={values.originAddress}
            onChange={(e) => set("originAddress", e.target.value)}
            rows={2}
            autoResize
            maxLength={300}
            invalid={!!errors.originAddress}
          />
        </FormField>
        {textField("vehiclePlate", "No. Kendaraan", { maxLength: 15, hint: "Untuk parkir, mis. B 1234 XYZ" })}
      </FormSection>

      <FormSection title="Kontak Darurat" description="Dihubungi jika terjadi sesuatu pada penghuni.">
        {textField("emergencyContactName", "Nama", { maxLength: 80, className: "col-12 md:col-4" })}
        {textField("emergencyContactPhone", "No. Telepon", {
          maxLength: 20,
          type: "tel",
          inputMode: "tel",
          className: "col-12 md:col-4",
        })}
        {textField("emergencyContactRelation", "Hubungan", {
          maxLength: 40,
          hint: "Contoh: Orang tua, Saudara",
          className: "col-12 md:col-4",
        })}
      </FormSection>

      <FormSection title="Catatan">
        <FormField label="Catatan Internal" htmlFor="notes" hint="Hanya terlihat oleh admin." error={errors.notes} className="col-12">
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
