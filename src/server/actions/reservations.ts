"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  approveReservationSchema,
  reservationReasonSchema,
  reservationSchema,
  type ApproveReservationValues,
  type ReservationFormValues,
  type ReservationReasonValues,
} from "@/lib/validations/reservation";
import {
  approveReservation,
  cancelOwnReservation,
  createReservation,
  declineReservation,
} from "@/server/services/reservations";
import { runRule } from "@/server/services/rule-error";
import type { ActionResult, FormResult } from "@/types/action";

/** Status kamar ikut berubah, jadi katalog, admin, dan reservasi tamu disegarkan sekaligus */
async function run<T>(id: string, task: () => Promise<unknown>): Promise<FormResult<T>> {
  const result = await runRule<T>(id, task);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function createReservationAction(
  roomId: string,
  input: ReservationFormValues,
): Promise<FormResult<ReservationFormValues>> {
  const user = await requireRole("GUEST", "TENANT");
  const parsed = reservationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(roomId, () => createReservation(user.id, roomId, parsed.data));
}

export async function cancelReservationAction(id: string): Promise<ActionResult> {
  const user = await requireRole("GUEST", "TENANT");
  const result = await run(id, () => cancelOwnReservation(user.id, id));
  return result.ok ? { ok: true } : { ok: false, error: result.error ?? "Reservasi gagal dibatalkan." };
}

export async function approveReservationAction(
  id: string,
  input: ApproveReservationValues,
): Promise<FormResult<ApproveReservationValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = approveReservationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => approveReservation(admin.id, id, parsed.data.holdUntil));
}

/** Tolak (Menunggu) atau batalkan (Disetujui) */
export async function declineReservationAction(
  id: string,
  input: ReservationReasonValues,
): Promise<FormResult<ReservationReasonValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = reservationReasonSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => declineReservation(admin.id, id, parsed.data.reason));
}
