import { z } from "zod";
import { addDaysIso, isValidIsoDate, todayIso } from "@/lib/utils/date";
import { PHONE_ID_REGEX } from "@/lib/validations/auth";
import { optionalText, requiredText } from "@/lib/validations/helpers";

export const RESERVATION_LIMITS = {
  /** Tanggal masuk paling jauh dari hari ini */
  moveInMaxDays: 90,
  /** Kamar bisa ditahan paling lama sekian hari setelah tanggal masuk */
  holdAfterMoveInDays: 30,
} as const;

/** Pilihan lama sewa (bulan); 1 = kontrak bulanan yang diperpanjang tiap bayar */
export const RESERVATION_DURATIONS = [1, 3, 6, 12, 24] as const;
export const durationLabel = (months: number) => (months === 1 ? "Bulanan" : `${months} bulan`);

export type ReservationFormValues = {
  fullName: string;
  phone: string;
  gender: "MALE" | "FEMALE" | null;
  /** "YYYY-MM-DD" */
  moveInDate: string;
  durationMonths: number;
  notes: string;
  /** Wajib dicentang jika ada Syarat & Ketentuan yang berlaku (dicek di server) */
  acceptTerms: boolean;
};

export const reservationSchema = z
  .object({
    fullName: requiredText("Nama lengkap", 100).pipe(z.string().min(3, "Nama minimal 3 karakter")),
    phone: z.string().trim().regex(PHONE_ID_REGEX, "Nomor HP tidak valid (contoh: 081234567890)"),
    gender: z.enum(["MALE", "FEMALE"], { message: "Jenis kelamin wajib dipilih" }),
    moveInDate: z.string().min(1, "Tanggal masuk wajib diisi").refine(isValidIsoDate, "Tanggal masuk tidak valid"),
    durationMonths: z
      .number()
      .refine((n) => (RESERVATION_DURATIONS as readonly number[]).includes(n), "Lama sewa wajib dipilih"),
    notes: optionalText("Catatan", 500),
    acceptTerms: z.boolean(),
  })
  .superRefine((d, ctx) => {
    const today = todayIso();
    const max = addDaysIso(today, RESERVATION_LIMITS.moveInMaxDays);
    if (d.moveInDate < today) {
      ctx.addIssue({ code: "custom", path: ["moveInDate"], message: "Tanggal masuk tidak boleh sebelum hari ini" });
    } else if (d.moveInDate > max) {
      ctx.addIssue({
        code: "custom",
        path: ["moveInDate"],
        message: `Tanggal masuk maksimal ${RESERVATION_LIMITS.moveInMaxDays} hari dari sekarang`,
      });
    }
  });
export type ReservationData = z.output<typeof reservationSchema>;

/** Admin menyetujui: kamar ditahan s.d. akhir tanggal ini */
export type ApproveReservationValues = { holdUntil: string };
export const approveReservationSchema = z
  .object({ holdUntil: z.string().min(1, "Batas waktu wajib diisi").refine(isValidIsoDate, "Tanggal tidak valid") })
  .refine((d) => d.holdUntil >= todayIso(), { path: ["holdUntil"], message: "Batas waktu tidak boleh sebelum hari ini" });

export type ReservationReasonValues = { reason: string };
export const reservationReasonSchema = z.object({ reason: requiredText("Alasan", 300) });
