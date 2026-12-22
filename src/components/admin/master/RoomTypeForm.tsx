"use client";

/**
 * Form Tambah / Ubah Tipe Kamar. Pola sama dengan form kamar:
 * PageHeader (di page) → card berisi FormSection → tombol Batal/Simpan di kanan bawah.
 */

import { useState } from "react";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { FacilityPicker } from "@/components/admin/FacilityPicker";
import { FormActions } from "@/components/ui/FormActions";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { FormSwitch } from "@/components/ui/FormSwitch";
import { useResourceForm } from "@/composables/useResourceForm";
import { roomTypeSchema, type RoomTypeFormValues } from "@/lib/validations/room-type";
import { createRoomTypeAction, updateRoomTypeAction } from "@/server/actions/room-types";
import type { FacilityOption } from "@/server/queries/rooms";

const LIST_HREF = "/admin/master/tipe-kamar";

type RoomTypeFormProps = {
  /** Diisi saat mode Ubah */
  id?: string;
  initial: RoomTypeFormValues;
  /** Jumlah kamar yang memakai tipe ini (mode Ubah) */
  roomCount?: number;
  facilities: FacilityOption[];
};

export function RoomTypeForm({ id, initial, roomCount = 0, facilities }: RoomTypeFormProps) {
  const isEdit = Boolean(id);
  const form = useResourceForm({
    initial,
    schema: roomTypeSchema,
    submit: (values) => (id ? updateRoomTypeAction(id, values) : createRoomTypeAction(values)),
    successMessage: (data) => (isEdit ? `Tipe ${data.name} diperbarui.` : `Tipe ${data.name} ditambahkan.`),
    redirectTo: LIST_HREF,
  });
  const { values, set, errors } = form;
  // Bertambah jika admin membuat fasilitas baru dari form ini
  const [facilityOptions, setFacilityOptions] = useState(facilities);

  return (
    <form onSubmit={form.handleSubmit} noValidate className="app-card form-card">
      {form.formError && <Message severity="error" text={form.formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Informasi Tipe" description="Nama dan keterangan yang tampil di katalog.">
        <FormField label="Nama Tipe" htmlFor="name" required hint="Contoh: Standard, Deluxe, VIP" error={errors.name} className="col-12 md:col-6">
          <InputText
            id="name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            invalid={!!errors.name}
            maxLength={40}
            autoFocus={!isEdit}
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
        <FormField label="Deskripsi" htmlFor="description" error={errors.description} className="col-12">
          <InputTextarea
            id="description"
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            rows={3}
            autoResize
            maxLength={1000}
            invalid={!!errors.description}
          />
        </FormField>
        <FormSwitch
          id="isActive"
          label="Aktif"
          description="Tipe nonaktif tidak bisa dipilih saat menambah kamar. Kamar yang sudah memakainya tetap aman."
          checked={values.isActive}
          onChange={(v) => set("isActive", v)}
        />
      </FormSection>

      <FormSection
        title="Harga & Ukuran"
        description="Berlaku untuk semua kamar bertipe ini yang tidak punya harga atau luas khusus."
      >
        <FormField
          label="Harga Dasar / Bulan"
          htmlFor="basePrice"
          required
          hint={
            isEdit && roomCount > 0
              ? `Dipakai ${roomCount} kamar. Kontrak yang sudah berjalan tidak ikut berubah.`
              : undefined
          }
          error={errors.basePrice}
          className="col-12 md:col-6"
        >
          <InputNumber
            inputId="basePrice"
            value={values.basePrice}
            onValueChange={(e) => set("basePrice", e.value ?? null)}
            mode="currency"
            currency="IDR"
            locale="id-ID"
            maxFractionDigits={0}
            min={0}
            placeholder="Contoh: Rp 1.200.000"
            invalid={!!errors.basePrice}
          />
        </FormField>
        <FormField label="Luas Kamar" htmlFor="sizeSqm" error={errors.sizeSqm} className="col-12 md:col-3">
          <InputNumber
            inputId="sizeSqm"
            value={values.sizeSqm}
            onValueChange={(e) => set("sizeSqm", e.value ?? null)}
            suffix=" m²"
            locale="id-ID"
            maxFractionDigits={1}
            min={0}
            placeholder="Contoh: 9 m²"
            invalid={!!errors.sizeSqm}
          />
        </FormField>
        <FormField label="Kapasitas" htmlFor="capacity" required error={errors.capacity} className="col-12 md:col-3">
          <InputNumber
            inputId="capacity"
            value={values.capacity}
            onValueChange={(e) => set("capacity", e.value ?? null)}
            suffix=" orang"
            min={1}
            max={10}
            showButtons
            invalid={!!errors.capacity}
          />
        </FormField>
      </FormSection>

      <FormSection title="Fasilitas Standar" description="Otomatis dimiliki semua kamar bertipe ini.">
        <FormField
          label="Fasilitas"
          htmlFor="facilityIds"
          hint="Belum ada di daftar? Ketik namanya di kotak cari lalu klik Tambah."
          error={errors.facilityIds}
          className="col-12"
        >
          <FacilityPicker
            inputId="facilityIds"
            value={values.facilityIds}
            onChange={(ids) => set("facilityIds", ids)}
            options={facilityOptions}
            standardNames={[]}
            placeholder="Pilih fasilitas standar"
            onCreated={(facility) =>
              setFacilityOptions((list) => (list.some((f) => f.id === facility.id) ? list : [...list, facility]))
            }
            invalid={!!errors.facilityIds}
          />
        </FormField>
      </FormSection>

      <FormActions cancelHref={LIST_HREF} isEdit={isEdit} pending={form.pending} />
    </form>
  );
}
