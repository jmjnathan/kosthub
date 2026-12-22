"use client";

import { Dropdown } from "primereact/dropdown";
import { ICON_OPTIONS } from "@/constants/icons";

type IconOption = { value: string; label: string };

type IconPickerProps = {
  inputId: string;
  value: string | null;
  onChange: (icon: string | null) => void;
  invalid?: boolean;
};

function IconLabel({ option, placeholder }: { option?: IconOption | null; placeholder?: string }) {
  if (!option) return <span>{placeholder}</span>;
  return (
    <span className="flex align-items-center gap-2">
      <i className={option.value} aria-hidden />
      {option.label}
    </span>
  );
}

/** Dropdown pilih ikon (PrimeIcons) dengan pratinjau; kosong = ikon bawaan ✓ */
export function IconPicker({ inputId, value, onChange, invalid }: IconPickerProps) {
  // Ikon lama yang tidak ada di daftar tetap ditampilkan
  const options: IconOption[] =
    value && !ICON_OPTIONS.some((o) => o.value === value)
      ? [...ICON_OPTIONS, { value, label: value.replace("pi pi-", "") }]
      : [...ICON_OPTIONS];

  return (
    <Dropdown
      inputId={inputId}
      value={value}
      options={options}
      onChange={(e) => onChange(e.value ?? null)}
      placeholder="Pilih ikon"
      filter
      filterPlaceholder="Cari ikon"
      showClear
      invalid={invalid}
      itemTemplate={(o: IconOption) => <IconLabel option={o} />}
      valueTemplate={(o: IconOption | null, props) => <IconLabel option={o} placeholder={props.placeholder} />}
    />
  );
}
