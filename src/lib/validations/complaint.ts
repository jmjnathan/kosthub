import { z } from "zod";
import { optionalText, requiredText } from "@/lib/validations/helpers";

export const COMPLAINT_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type ComplaintPriorityValue = (typeof COMPLAINT_PRIORITIES)[number];

/** Foto kerusakan (opsional), dikompres di browser sebelum diunggah */
export const COMPLAINT_PHOTO_LIMITS = {
  maxCount: 4,
  maxBytes: 2 * 1024 * 1024,
  accept: "image/jpeg,image/png,image/webp",
} as const;

// ---------- Penghuni: buat komplain ----------

export type ComplaintFormValues = { categoryId: string; title: string; description: string };

/** Field error form komplain: semua isian + "photos" */
export type ComplaintFormFields = ComplaintFormValues & { photos: unknown };

export const COMPLAINT_FORM_DEFAULTS: ComplaintFormValues = { categoryId: "", title: "", description: "" };

export const complaintSchema = z.object({
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  title: requiredText("Judul", 100),
  description: requiredText("Penjelasan", 2000),
});
export type ComplaintData = z.output<typeof complaintSchema>;

// ---------- Komentar (penghuni & admin), selesaikan, buka lagi ----------

export const COMPLAINT_NOTE_MAX = 1000;
export type ComplaintNoteValues = { note: string };
export const complaintNoteSchema = z.object({ note: requiredText("Catatan", COMPLAINT_NOTE_MAX) });

// ---------- Admin: proses / atur penanganan ----------

export type HandleComplaintValues = {
  priority: ComplaintPriorityValue;
  /** Admin yang menangani; null = belum ditentukan */
  assigneeId: string | null;
  note: string;
};
export const handleComplaintSchema = z.object({
  priority: z.enum(COMPLAINT_PRIORITIES, { message: "Prioritas wajib dipilih" }),
  assigneeId: z.string().min(1).nullable(),
  note: optionalText("Catatan", COMPLAINT_NOTE_MAX),
});
export type HandleComplaintData = z.output<typeof handleComplaintSchema>;

export const complaintRatingSchema = z.number().int().min(1).max(5);
