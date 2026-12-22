import { z } from "zod";
import { isValidIsoDate, todayIso } from "@/lib/utils/date";
import { optionalText, requiredText } from "@/lib/validations/helpers";

export type AnnouncementFormValues = {
  title: string;
  content: string;
  /** Tampil mulai tanggal ini, "YYYY-MM-DD" (WIB) */
  startDate: string;
  /** Hari terakhir tampil; kosong = sampai dihapus / disembunyikan */
  endDate: string;
  isPinned: boolean;
  isPublished: boolean;
  /** Kirim notifikasi lonceng ke penghuni saat disimpan (hanya jika langsung tayang) */
  notify: boolean;
};

export const announcementSchema = z
  .object({
    title: requiredText("Judul", 100),
    content: requiredText("Isi pengumuman", 2000),
    startDate: z.string().min(1, "Tanggal mulai wajib diisi").refine(isValidIsoDate, "Tanggal tidak valid"),
    endDate: optionalText("Tanggal akhir", 10).refine((v) => v === "" || isValidIsoDate(v), "Tanggal tidak valid"),
    isPinned: z.boolean(),
    isPublished: z.boolean(),
    notify: z.boolean(),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "Tanggal akhir tidak boleh sebelum tanggal mulai",
  });
export type AnnouncementData = z.output<typeof announcementSchema>;

/** Tayang sekarang? (menentukan apakah notifikasi boleh dikirim) */
export const isLiveNow = (d: { isPublished: boolean; startDate: string; endDate: string }, today = todayIso()) =>
  d.isPublished && d.startDate !== "" && d.startDate <= today && (!d.endDate || d.endDate >= today);
