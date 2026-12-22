"use client";

/**
 * Pilih fasilitas tambahan kamar, sekaligus bisa menambah fasilitas baru:
 * ketik nama di kotak cari → jika belum ada, klik "Tambah" (atau tekan Enter) → langsung tersimpan & terpilih.
 */

import { useRef, useState, useTransition } from "react";
import { Button } from "primereact/button";
import { MultiSelect } from "primereact/multiselect";
import { useToast } from "@/composables/useToast";
import { facilityNameSchema } from "@/lib/validations/facility";
import { quickAddFacilityAction } from "@/server/actions/facilities";
import type { FacilityOption } from "@/server/queries/rooms";

type FacilityPickerProps = {
  inputId: string;
  value: string[];
  onChange: (ids: string[]) => void;
  /** Fasilitas yang bisa dipilih */
  options: FacilityOption[];
  /** Form kamar: nama fasilitas standar tipe terpilih (tidak perlu ditambahkan lagi) */
  standardNames?: string[];
  placeholder?: string;
  roomTypeName?: string;
  /** Dipanggil setelah fasilitas baru tersimpan, agar masuk ke daftar pilihan */
  onCreated: (facility: FacilityOption) => void;
  invalid?: boolean;
};

const sameName = (a: string, b: string) => a.localeCompare(b, "id", { sensitivity: "base" }) === 0;

export function FacilityPicker({
  inputId,
  value,
  onChange,
  options,
  standardNames = [],
  roomTypeName,
  placeholder = "Pilih fasilitas tambahan",
  onCreated,
  invalid,
}: FacilityPickerProps) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [adding, startAdding] = useTransition();
  // Kosongkan kotak cari setelah menambah, agar daftar lengkap tampil lagi dengan fasilitas baru tercentang
  const resetFilter = useRef<() => void>(undefined);

  const text = query.trim().replace(/\s+/g, " ");
  const standardMatch = text ? standardNames.find((n) => sameName(n, text)) : undefined;
  const optionMatch = text ? options.find((f) => sameName(f.name, text)) : undefined;
  const canCreate = text.length > 0 && !standardMatch && !optionMatch;
  const hasResults = options.some((f) => f.name.toLocaleLowerCase("id").includes(text.toLocaleLowerCase("id")));

  function addFacility() {
    if (!canCreate || adding) return;
    const parsed = facilityNameSchema.safeParse(text);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    startAdding(async () => {
      const result = await quickAddFacilityAction(parsed.data);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onCreated(result.facility);
      if (!value.includes(result.facility.id)) onChange([...value, result.facility.id]);
      resetFilter.current?.();
      toast.success(`Fasilitas ${result.facility.name} ditambahkan dan dipilih.`);
    });
  }

  return (
    <MultiSelect
      inputId={inputId}
      value={value}
      options={options}
      optionLabel="name"
      optionValue="id"
      onChange={(e) => onChange(e.value ?? [])}
      display="chip"
      placeholder={placeholder}
      invalid={invalid}
      filter
      filterPlaceholder="Cari atau ketik fasilitas baru"
      onFilter={(e) => setQuery(e.filter)}
      resetFilterOnHide
      emptyMessage="Belum ada fasilitas. Ketik nama di kotak cari untuk menambah."
      emptyFilterMessage={standardMatch ? "Tidak perlu ditambahkan" : "Belum ada di daftar"}
      filterTemplate={(opts) => {
        resetFilter.current = opts.filterOptions?.reset;
        // Tipe PrimeReact menyebut HTMLDivElement, padahal isinya elemen JSX kotak cari bawaan
        return opts.element as unknown as React.ReactNode;
      }}
      // Header hanya kotak cari (tanpa "pilih semua" & tombol tutup).
      // Enter saat tidak ada hasil = tambah fasilitas baru.
      panelHeaderTemplate={(opts) => (
        <div
          className={opts.className}
          onKeyDownCapture={(e) => {
            if (e.key === "Enter" && canCreate && !hasResults) {
              e.preventDefault();
              e.stopPropagation();
              addFacility();
            }
          }}
        >
          {opts.filterElement}
        </div>
      )}
      panelFooterTemplate={() =>
        canCreate ? (
          <div className="multiselect-footer">
            <Button
              type="button"
              icon="pi pi-plus"
              label={`Tambah fasilitas "${text}"`}
              text
              size="small"
              loading={adding}
              onClick={addFacility}
            />
          </div>
        ) : standardMatch ? (
          <div className="multiselect-footer multiselect-footer--note">
            <i className="pi pi-info-circle" aria-hidden />
            {standardMatch} sudah termasuk fasilitas standar tipe {roomTypeName}.
          </div>
        ) : null
      }
    />
  );
}
