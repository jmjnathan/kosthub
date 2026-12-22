"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import {
  COMPLAINT_PHOTO_LIMITS,
  complaintNoteSchema,
  complaintRatingSchema,
  complaintSchema,
  handleComplaintSchema,
  type ComplaintFormFields,
  type ComplaintFormValues,
  type ComplaintNoteValues,
  type HandleComplaintValues,
} from "@/lib/validations/complaint";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  cancelComplaint,
  commentComplaint,
  createComplaint,
  handleComplaint,
  rateComplaint,
  reopenComplaint,
  resolveComplaint,
} from "@/server/services/complaints";
import { parsePhotoForm, removeFiles, storePhotos } from "@/server/services/photos";
import { runRule } from "@/server/services/rule-error";
import type { ActionResult, FormResult } from "@/types/action";

const PHOTO_FOLDER = "complaints"; // folder privat, lihat app/uploads/[...path]/route.ts

function revalidateComplaints() {
  revalidatePath("/admin", "layout"); // tiket, dashboard, notifikasi
  revalidatePath("/portal", "layout");
}

/** Jalankan aksi; pelanggaran aturan (RuleError) menjadi pesan di form */
async function run<T>(id: string, task: () => Promise<unknown>): Promise<FormResult<T>> {
  const result = await runRule<T>(id, task);
  if (result.ok) revalidateComplaints();
  return result;
}

const toActionResult = (r: FormResult<unknown>): ActionResult =>
  r.ok ? { ok: true } : { ok: false, error: r.error ?? "Aksi gagal. Coba lagi." };

// ---------- Penghuni ----------

export async function createComplaintAction(
  input: ComplaintFormValues,
  photoForm: FormData,
): Promise<FormResult<ComplaintFormFields>> {
  const user = await requireRole("TENANT");
  const parsed = complaintSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };

  const photos = parsePhotoForm(photoForm, COMPLAINT_PHOTO_LIMITS);
  if ("error" in photos) return { ok: false, fieldErrors: { photos: photos.error } };
  const stored = await storePhotos(photos.files, PHOTO_FOLDER);
  if ("error" in stored) return { ok: false, fieldErrors: { photos: stored.error } };

  let saved = false;
  try {
    const result = await run<ComplaintFormFields>("", () => createComplaint(user.id, parsed.data, stored));
    saved = result.ok;
    return result;
  } finally {
    if (!saved) await removeFiles(stored.map((s) => s.key));
  }
}

export async function cancelComplaintAction(id: string): Promise<ActionResult> {
  const user = await requireRole("TENANT");
  return toActionResult(await run(id, async () => removeFiles(await cancelComplaint(user.id, id))));
}

export async function rateComplaintAction(id: string, rating: number): Promise<ActionResult> {
  const user = await requireRole("TENANT");
  const parsed = complaintRatingSchema.safeParse(rating);
  if (!parsed.success) return { ok: false, error: "Pilih 1 sampai 5 bintang." };
  return toActionResult(await run(id, () => rateComplaint(user.id, id, parsed.data)));
}

// ---------- Penghuni & admin ----------

export async function commentComplaintAction(id: string, input: ComplaintNoteValues): Promise<FormResult<ComplaintNoteValues>> {
  const user = await requireRole("ADMIN", "TENANT");
  const parsed = complaintNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => commentComplaint({ id: user.id, isAdmin: user.role === "ADMIN" }, id, parsed.data.note));
}

// ---------- Admin ----------

export async function handleComplaintAction(
  id: string,
  input: HandleComplaintValues,
): Promise<FormResult<HandleComplaintValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = handleComplaintSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => handleComplaint(admin.id, id, parsed.data));
}

export async function resolveComplaintAction(id: string, input: ComplaintNoteValues): Promise<FormResult<ComplaintNoteValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = complaintNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => resolveComplaint(admin.id, id, parsed.data.note));
}

export async function reopenComplaintAction(id: string, input: ComplaintNoteValues): Promise<FormResult<ComplaintNoteValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = complaintNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => reopenComplaint(admin.id, id, parsed.data.note));
}
