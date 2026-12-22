"use client";

import { Dropdown } from "primereact/dropdown";
import { DateInput } from "@/components/ui/DateInput";
import { FormField } from "@/components/ui/FormField";
import { addDaysIso, todayIso } from "@/lib/utils/date";
import { SURVEY_LIMITS, SURVEY_TIMES, slotIsOpen } from "@/lib/validations/survey";

type SurveySlotFieldsProps = {
  date: string;
  time: string;
  onChange: (patch: { date?: string; time?: string }) => void;
  errors: { date?: string; time?: string };
  /** Slot terisi, mis. "2026-12-24T09:00" */
  booked: string[];
  /** Jeda minimal dari sekarang (jam) */
  leadHours: number;
};

/** Pilihan tanggal + jam kunjungan; jam yang terisi / sudah lewat tidak bisa dipilih */
export function SurveySlotFields({ date, time, onChange, errors, booked, leadHours }: SurveySlotFieldsProps) {
  const today = todayIso();
  const reason = (day: string, t: string) =>
    !day ? "" : booked.includes(`${day}T${t}`) ? "terisi" : slotIsOpen(day, t, leadHours) ? "" : "lewat";
  const options = SURVEY_TIMES.map((t) => {
    const why = reason(date, t);
    return { value: t, label: `${t.replace(":", ".")} WIB${why ? ` (${why})` : ""}`, disabled: why !== "" };
  });
  const full = date !== "" && options.every((o) => o.disabled);

  return (
    <>
      <FormField label="Tanggal" htmlFor="date" required error={errors.date} className="col-12 md:col-6">
        <DateInput
          inputId="date"
          value={date}
          // Jam yang tidak tersedia di tanggal baru dikosongkan
          onChange={(d) => onChange({ date: d, ...(reason(d, time) && { time: "" }) })}
          minDate={today}
          maxDate={addDaysIso(today, SURVEY_LIMITS.maxDays)}
          invalid={!!errors.date}
        />
      </FormField>
      <FormField
        label="Jam"
        htmlFor="time"
        required
        error={errors.time}
        hint={full ? "Semua jam di tanggal ini sudah tidak tersedia. Pilih tanggal lain." : undefined}
        className="col-12 md:col-6"
      >
        <Dropdown
          inputId="time"
          value={time || null}
          options={options}
          onChange={(e) => onChange({ time: e.value ?? "" })}
          placeholder={date ? "Pilih jam" : "Pilih tanggal dulu"}
          disabled={!date}
          invalid={!!errors.time}
        />
      </FormField>
    </>
  );
}
