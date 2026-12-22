"use client";

import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Message } from "primereact/message";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { IconPicker } from "@/components/ui/IconPicker";
import { useResourceForm } from "@/composables/useResourceForm";
import { FACILITY_KIND } from "@/constants/status";
import { facilitySchema, type FacilityFormValues } from "@/lib/validations/facility";
import { createFacilityAction, updateFacilityAction } from "@/server/actions/facilities";

const LIST_HREF = "/admin/master/fasilitas";
const KIND_OPTIONS = [
  { value: false, label: FACILITY_KIND.IN_ROOM },
  { value: true, label: FACILITY_KIND.SHARED },
];

type FacilityFormProps = {
  id?: string;
  initial: FacilityFormValues;
  /** Pemakaian saat ini (mode Ubah) */
  usage?: { typeCount: number; roomCount: number };
};

export function FacilityForm({ id, initial, usage }: FacilityFormProps) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: facilitySchema,
    submit: (values) => (id ? updateFacilityAction(id, values) : createFacilityAction(values)),
    successMessage: (data) => (isEdit ? `Fasilitas ${data.name} diperbarui.` : `Fasilitas ${data.name} ditambahkan.`),
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;
  const inUse = (usage?.typeCount ?? 0) + (usage?.roomCount ?? 0) > 0;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Informasi Fasilitas" description="Nama & ikon tampil di kartu kamar pada katalog.">
        <FormField label="Nama Fasilitas" htmlFor="name" required hint="Contoh: AC, Kulkas, Meja Belajar" error={errors.name} className="col-12 md:col-6">
          <InputText
            id="name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            invalid={!!errors.name}
            maxLength={40}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField label="Ikon" htmlFor="icon" hint="Kosongkan untuk memakai ikon ✓." error={errors.icon} className="col-12 md:col-6">
          <IconPicker inputId="icon" value={values.icon} onChange={(v) => set("icon", v)} invalid={!!errors.icon} />
        </FormField>
        <FormField
          label="Jenis"
          htmlFor="isShared"
          required
          hint={
            values.isShared
              ? inUse
                ? "Fasilitas bersama tidak tampil lagi sebagai pilihan di form kamar & tipe kamar."
                : "Dipakai bersama semua penghuni (dapur, parkir), tidak dipasang per kamar."
              : "Ada di dalam kamar; bisa dipasang ke tipe kamar atau kamar tertentu."
          }
          error={errors.isShared}
          className="col-12 md:col-6"
        >
          <Dropdown
            inputId="isShared"
            value={values.isShared}
            options={KIND_OPTIONS}
            onChange={(e) => set("isShared", e.value)}
            invalid={!!errors.isShared}
          />
        </FormField>
        <FormField
          label="Urutan Tampil"
          htmlFor="sortOrder"
          hint="Angka kecil tampil lebih dulu. Kosongkan untuk taruh paling akhir."
          error={errors.sortOrder}
          className="col-12 md:col-6"
        >
          <InputNumber
            inputId="sortOrder"
            value={values.sortOrder}
            onValueChange={(e) => set("sortOrder", e.value ?? null)}
            min={0}
            max={9999}
            useGrouping={false}
            invalid={!!errors.sortOrder}
          />
        </FormField>
        <FormSwitch
          id="isActive"
          label="Aktif"
          description={
            inUse
              ? "Jika dinonaktifkan, fasilitas tidak tampil di katalog dan tidak bisa dipilih lagi (data tipe/kamar tetap aman)."
              : "Fasilitas nonaktif tidak tampil di katalog dan tidak bisa dipilih di form kamar & tipe kamar."
          }
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
        />
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
