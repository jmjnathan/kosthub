"use client";

import { Calendar } from "primereact/calendar";
import { parseIsoDate, toIsoDate } from "@/lib/utils/date";

type DateInputProps = {
  inputId: string;
  /** "YYYY-MM-DD", kosong = belum diisi */
  value: string;
  onChange: (iso: string) => void;
  /** Batas pilihan, "YYYY-MM-DD" */
  minDate?: string;
  maxDate?: string;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
};

/**
 * Isian tanggal (tanpa jam) yang nilainya teks "YYYY-MM-DD", bukan objek Date,
 * agar tanggal tidak bergeser saat dikirim ke server yang berjalan di UTC.
 * <DateInput inputId="startDate" value={values.startDate} onChange={(v) => set("startDate", v)} />
 */
export function DateInput({
  inputId,
  value,
  onChange,
  minDate,
  maxDate,
  invalid,
  disabled,
  placeholder = "dd/mm/yyyy",
}: DateInputProps) {
  return (
    <Calendar
      inputId={inputId}
      value={parseIsoDate(value)}
      onChange={(e) => onChange(e.value instanceof Date ? toIsoDate(e.value) : "")}
      dateFormat="dd/mm/yy"
      minDate={parseIsoDate(minDate) ?? undefined}
      maxDate={parseIsoDate(maxDate) ?? undefined}
      showIcon
      showButtonBar
      invalid={invalid}
      disabled={disabled}
      placeholder={placeholder}
    />
  );
}
