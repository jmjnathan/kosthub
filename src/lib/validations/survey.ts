import { z } from "zod";
import { addDaysIso, isValidIsoDate, todayIso, wibDateIso, wibTime } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { PHONE_ID_REGEX } from "@/lib/validations/auth";
import { optionalText, requiredText } from "@/lib/validations/helpers";

/** Jam kunjungan (WIB). Satu jam hanya untuk satu kunjungan; ubah di sini jika jam operasional berubah. */
export const SURVEY_TIMES = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"] as const;

export const SURVEY_LIMITS = {
  /** Jadwal paling jauh dari hari ini */
  maxDays: 30,
  /** Tamu memesan paling lambat sekian jam sebelum kunjungan */
  leadHours: 2,
} as const;

/** "2026-12-24" + "09:00" (WIB) → waktu kunjungan */
export const slotToDate = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

/** Waktu kunjungan → kunci slot "2026-12-24T09:00" (WIB) */
export const slotKey = (at: Date) => `${wibDateIso(at)}T${wibTime(at)}`;

/** "2026-12-24", "09:00" → "Kamis, 24 Desember 2026, 09.00 WIB" */
export const slotLabel = (date: string, time: string) =>
  `${formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${time.replace(":", ".")} WIB`;

/** true jika jam itu masih bisa dipilih (belum lewat, dengan jeda `leadHours`) */
export const slotIsOpen = (date: string, time: string, leadHours: number, now = Date.now()) =>
  slotToDate(date, time).getTime() > now + leadHours * 3_600_000;

const slotShape = {
  date: z.string().min(1, "Tanggal wajib diisi").refine(isValidIsoDate, "Tanggal tidak valid"),
  time: z.string().refine((t) => (SURVEY_TIMES as readonly string[]).includes(t), "Jam wajib dipilih"),
};

const checkSlot = (leadHours: number) => (d: { date: string; time: string }, ctx: z.RefinementCtx) => {
  if (d.date < todayIso()) {
    ctx.addIssue({ code: "custom", path: ["date"], message: "Tanggal tidak boleh sebelum hari ini" });
  } else if (d.date > addDaysIso(todayIso(), SURVEY_LIMITS.maxDays)) {
    ctx.addIssue({ code: "custom", path: ["date"], message: `Tanggal maksimal ${SURVEY_LIMITS.maxDays} hari dari sekarang` });
  } else if (!slotIsOpen(d.date, d.time, leadHours)) {
    ctx.addIssue({
      code: "custom",
      path: ["time"],
      message: leadHours > 0 ? `Pilih jam minimal ${leadHours} jam dari sekarang` : "Jam ini sudah lewat",
    });
  }
};

/** Tamu membuat janji */
export type SurveyFormValues = {
  /** Kosong = belum memilih kamar tertentu */
  roomId: string;
  fullName: string;
  phone: string;
  date: string;
  time: string;
  notes: string;
};

export const surveySchema = z
  .object({
    roomId: z.string(),
    fullName: requiredText("Nama lengkap", 100).pipe(z.string().min(3, "Nama minimal 3 karakter")),
    phone: z.string().trim().regex(PHONE_ID_REGEX, "Nomor HP tidak valid (contoh: 081234567890)"),
    ...slotShape,
    notes: optionalText("Catatan", 500),
  })
  .superRefine(checkSlot(SURVEY_LIMITS.leadHours));
export type SurveyData = z.output<typeof surveySchema>;

/** Admin mengonfirmasi atau mengubah jadwal */
export type SurveyScheduleValues = { date: string; time: string; note: string };
export const surveyScheduleSchema = z.object({ ...slotShape, note: optionalText("Pesan", 300) }).superRefine(checkSlot(0));

export type SurveyReasonValues = { reason: string };
export const surveyReasonSchema = z.object({ reason: requiredText("Alasan", 300) });
