"use client";

/**
 * Form Tambah / Ubah Kamar — acuan untuk form menu admin lain.
 *  - Nilai form disimpan di state, dikirim ke Server Action sebagai objek (bukan FormData),
 *    karena input PrimeReact (Dropdown, InputNumber, MultiSelect) bekerja dengan nilai terkontrol.
 *    Hanya foto yang dikirim sebagai FormData terpisah (lihat PhotoUploader → buildPhotoForm).
 *  - Validasi zod yang sama dijalankan di klien (umpan balik cepat) dan di server (wajib).
 *  - Error per field tampil di bawah input; error umum tampil di atas form.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputSwitch } from "primereact/inputswitch";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import type { RoomStatus } from "@prisma/client";
import { FacilityPicker } from "@/components/admin/FacilityPicker";
import { FormField } from "@/components/ui/FormField";
import { FormSection } from "@/components/ui/FormSection";
import { PhotoUploader, buildPhotoForm, toPhotoItems, type PhotoItem } from "@/components/ui/PhotoUploader";
import { useToast } from "@/composables/useToast";
import { OCCUPANT_GENDER, ROOM_STATUS } from "@/constants/status";
import { formatRupiah } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  ROOM_MANUAL_STATUSES,
  ROOM_PHOTO_LIMITS,
  roomSchema,
  type RoomFormFields,
  type RoomFormValues,
} from "@/lib/validations/room";
import { createRoomAction, updateRoomAction } from "@/server/actions/rooms";
import type { FacilityOption, RoomTypeOption } from "@/server/queries/rooms";
import type { FieldErrors } from "@/types/action";

type RoomFormProps = {
  /** Diisi saat mode Ubah */
  roomId?: string;
  initial: RoomFormValues;
  /** Foto tersimpan (mode Ubah), urut tampil */
  initialPhotos?: { id: string; url: string }[];
  /** Status Terisi/Dipesan: ditampilkan tapi tidak bisa diubah */
  lockedStatus?: RoomStatus | null;
  roomTypes: RoomTypeOption[];
  facilities: FacilityOption[];
};

const LIST_HREF = "/admin/kamar";

const GENDER_OPTIONS = Object.entries(OCCUPANT_GENDER).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = ROOM_MANUAL_STATUSES.map((value) => ({ value, label: ROOM_STATUS[value].label }));

export function RoomForm({ roomId, initial, initialPhotos = [], lockedStatus, roomTypes, facilities }: RoomFormProps) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<RoomFormValues>(initial);
  const [photos, setPhotos] = useState<PhotoItem[]>(() => toPhotoItems(initialPhotos));
  // Bertambah jika admin membuat fasilitas baru dari form ini
  const [facilityOptions, setFacilityOptions] = useState<FacilityOption[]>(facilities);
  const [errors, setErrors] = useState<FieldErrors<RoomFormFields>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const isEdit = Boolean(roomId);

  function set<K extends keyof RoomFormValues>(key: K, value: RoomFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  const roomType = roomTypes.find((t) => t.id === values.roomTypeId);
  // Fasilitas standar tipe sudah otomatis ada, jadi tidak ditawarkan lagi sebagai tambahan
  // (yang sudah terpilih tetap ada di daftar agar label chip-nya tidak hilang)
  const extraFacilities = facilityOptions.filter(
    (f) => !roomType?.facilities.includes(f.name) || values.facilityIds.includes(f.id),
  );

  /** Ganti tipe: buang fasilitas tambahan yang ternyata sudah standar di tipe baru */
  function changeRoomType(id: string) {
    const standard = roomTypes.find((t) => t.id === id)?.facilities ?? [];
    const standardIds = facilityOptions.filter((f) => standard.includes(f.name)).map((f) => f.id);
    set("roomTypeId", id);
    set(
      "facilityIds",
      values.facilityIds.filter((fid) => !standardIds.includes(fid)),
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(undefined);

    const parsed = roomSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      return;
    }

    startTransition(async () => {
      const photoForm = buildPhotoForm(photos);
      const result = roomId
        ? await updateRoomAction(roomId, values, photoForm)
        : await createRoomAction(values, photoForm);
      if (result.ok) {
        toast.success(isEdit ? `Kamar ${parsed.data.code} diperbarui.` : `Kamar ${parsed.data.code} ditambahkan.`);
        router.push(LIST_HREF);
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error ?? (result.fieldErrors ? "Periksa kembali isian yang ditandai." : undefined));
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="app-card form-card">
      {formError && <Message severity="error" text={formError} className="w-full justify-content-start mb-4" />}

      <FormSection title="Informasi Kamar" description="Identitas kamar yang tampil di tabel dan katalog.">
        <FormField
          label="No. Kamar"
          htmlFor="code"
          required
          hint="Contoh: 101 atau A-101"
          error={errors.code}
          className="col-12 md:col-6"
        >
          <InputText
            id="code"
            value={values.code}
            onChange={(e) => set("code", e.target.value)}
            invalid={!!errors.code}
            maxLength={20}
            autoFocus={!isEdit}
          />
        </FormField>
        <FormField
          label="Nama Kamar"
          htmlFor="name"
          hint="Opsional, mis. Kamar Melati"
          error={errors.name}
          className="col-12 md:col-6"
        >
          <InputText
            id="name"
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            invalid={!!errors.name}
            maxLength={60}
          />
        </FormField>
        <FormField label="Tipe Kamar" htmlFor="roomTypeId" required error={errors.roomTypeId} className="col-12 md:col-6"
          hint={
            roomType
              ? `Harga dasar ${formatRupiah(roomType.basePrice)} · Fasilitas: ${roomType.facilities.join(", ") || "—"}`
              : undefined
          }
        >
          <Dropdown
            inputId="roomTypeId"
            value={values.roomTypeId || null}
            options={roomTypes}
            optionLabel="name"
            optionValue="id"
            onChange={(e) => changeRoomType(e.value ?? "")}
            placeholder="Pilih tipe kamar"
            invalid={!!errors.roomTypeId}
            emptyMessage="Belum ada tipe kamar. Tambahkan di Master Data → Tipe Kamar."
          />
        </FormField>
        <FormField label="Lantai" htmlFor="floor" required error={errors.floor} className="col-12 md:col-6">
          <InputNumber
            inputId="floor"
            value={values.floor}
            onValueChange={(e) => set("floor", e.value ?? null)}
            min={0}
            max={100}
            showButtons
            useGrouping={false}
            invalid={!!errors.floor}
          />
        </FormField>
      </FormSection>

      <FormSection
        title="Foto Kamar"
        description={`Maks. ${ROOM_PHOTO_LIMITS.maxCount} foto (JPG, PNG, atau WebP). Calon penghuni bisa menggeser foto-foto ini di katalog.`}
      >
        <div className="col-12 flex flex-column gap-2">
          <PhotoUploader
            id="photos"
            value={photos}
            onChange={(items) => {
              setPhotos(items);
              setErrors((e) => ({ ...e, photos: undefined }));
            }}
            onReject={(message) => setErrors((e) => ({ ...e, photos: message }))}
            limits={ROOM_PHOTO_LIMITS}
            invalid={!!errors.photos}
            disabled={pending}
          />
          {errors.photos && (
            <small className="p-error" role="alert">
              {errors.photos}
            </small>
          )}
        </div>
      </FormSection>

      <FormSection title="Harga & Ketersediaan" description="Kosongkan harga dan luas untuk mengikuti tipe kamar.">
        <FormField
          label="Harga Sewa Khusus / Bulan"
          htmlFor="priceOverride"
          hint="Kosongkan untuk memakai harga dasar tipe kamar."
          error={errors.priceOverride}
          className="col-12 md:col-6"
        >
          <InputNumber
            inputId="priceOverride"
            value={values.priceOverride}
            onValueChange={(e) => set("priceOverride", e.value ?? null)}
            mode="currency"
            currency="IDR"
            locale="id-ID"
            maxFractionDigits={0}
            min={0}
            placeholder={roomType ? `Ikut tipe: ${formatRupiah(roomType.basePrice)}` : "Ikut harga tipe kamar"}
            invalid={!!errors.priceOverride}
          />
        </FormField>
        <FormField label="Luas Kamar" htmlFor="sizeSqm" error={errors.sizeSqm} className="col-12 md:col-6">
          <InputNumber
            inputId="sizeSqm"
            value={values.sizeSqm}
            onValueChange={(e) => set("sizeSqm", e.value ?? null)}
            suffix=" m²"
            locale="id-ID"
            maxFractionDigits={1}
            min={0}
            placeholder={roomType?.sizeSqm ? `Ikut tipe: ${roomType.sizeSqm} m²` : "Contoh: 9 m²"}
            invalid={!!errors.sizeSqm}
          />
        </FormField>
        <FormField
          label="Status"
          htmlFor="status"
          required
          hint={lockedStatus ? "Status Terisi/Dipesan mengikuti kontrak & reservasi, tidak bisa diubah di sini." : undefined}
          error={errors.status}
          className="col-12 md:col-6"
        >
          {lockedStatus ? (
            <InputText id="status" value={ROOM_STATUS[lockedStatus].label} disabled />
          ) : (
            <Dropdown
              inputId="status"
              value={values.status}
              options={STATUS_OPTIONS}
              onChange={(e) => set("status", e.value)}
              invalid={!!errors.status}
            />
          )}
        </FormField>
        <FormField
          label="Peruntukan"
          htmlFor="occupantGender"
          required
          error={errors.occupantGender}
          className="col-12 md:col-6"
        >
          <Dropdown
            inputId="occupantGender"
            value={values.occupantGender}
            options={GENDER_OPTIONS}
            onChange={(e) => set("occupantGender", e.value)}
            invalid={!!errors.occupantGender}
          />
        </FormField>
      </FormSection>

      <FormSection title="Fasilitas & Katalog">
        <FormField
          label="Fasilitas Tambahan"
          htmlFor="facilityIds"
          hint="Di luar fasilitas standar tipe kamar. Belum ada di daftar? Ketik namanya di kotak cari lalu klik Tambah."
          error={errors.facilityIds}
          className="col-12"
        >
          <FacilityPicker
            inputId="facilityIds"
            value={values.facilityIds}
            onChange={(ids) => set("facilityIds", ids)}
            options={extraFacilities}
            standardNames={roomType?.facilities ?? []}
            roomTypeName={roomType?.name}
            onCreated={(facility) =>
              setFacilityOptions((list) => (list.some((f) => f.id === facility.id) ? list : [...list, facility]))
            }
            invalid={!!errors.facilityIds}
          />
        </FormField>
        <FormField
          label="Deskripsi"
          htmlFor="description"
          hint="Tampil di halaman detail kamar pada katalog."
          error={errors.description}
          className="col-12"
        >
          <InputTextarea
            id="description"
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            rows={4}
            autoResize
            maxLength={2000}
            invalid={!!errors.description}
          />
        </FormField>
        <div className="col-12">
          <label htmlFor="isPublished" className="form-switch">
            <InputSwitch
              inputId="isPublished"
              checked={values.isPublished}
              onChange={(e) => set("isPublished", e.value)}
            />
            <span>
              <span className="block font-medium text-900">Tampilkan di katalog</span>
              <small className="text-500">Calon penghuni bisa melihat kamar ini saat statusnya Tersedia.</small>
            </span>
          </label>
        </div>
      </FormSection>

      <div className="form-actions">
        <Link href={LIST_HREF} className="p-button p-component p-button-secondary p-button-outlined no-underline">
          Batal
        </Link>
        <Button type="submit" label={isEdit ? "Simpan Perubahan" : "Simpan"} icon="pi pi-check" loading={pending} />
      </div>
    </form>
  );
}
