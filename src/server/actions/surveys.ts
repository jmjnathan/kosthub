"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  surveyReasonSchema,
  surveyScheduleSchema,
  surveySchema,
  type SurveyFormValues,
  type SurveyReasonValues,
  type SurveyScheduleValues,
} from "@/lib/validations/survey";
import { runRule } from "@/server/services/rule-error";
import { cancelOwnSurvey, createSurvey, declineSurvey, finishSurvey, scheduleSurvey } from "@/server/services/surveys";
import type { ActionResult, FormResult } from "@/types/action";

async function run<T>(id: string, task: () => Promise<unknown>): Promise<FormResult<T>> {
  const result = await runRule<T>(id, task);
  if (result.ok) {
    revalidatePath("/admin/survey");
    revalidatePath("/survey", "layout");
  }
  return result;
}

const toActionResult = (r: FormResult<object>): ActionResult =>
  r.ok ? { ok: true } : { ok: false, error: r.error ?? "Perubahan gagal disimpan." };

export async function createSurveyAction(input: SurveyFormValues): Promise<FormResult<SurveyFormValues>> {
  const user = await requireRole("GUEST", "TENANT");
  const parsed = surveySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(user.id, () => createSurvey(user.id, parsed.data));
}

export async function cancelSurveyAction(id: string): Promise<ActionResult> {
  const user = await requireRole("GUEST", "TENANT");
  return toActionResult(await run(id, () => cancelOwnSurvey(user.id, id)));
}

/** Konfirmasi / ubah jadwal */
export async function scheduleSurveyAction(id: string, input: SurveyScheduleValues): Promise<FormResult<SurveyScheduleValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = surveyScheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => scheduleSurvey(admin.id, id, parsed.data));
}

export async function declineSurveyAction(id: string, input: SurveyReasonValues): Promise<FormResult<SurveyReasonValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = surveyReasonSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  return run(id, () => declineSurvey(admin.id, id, parsed.data.reason));
}

export async function finishSurveyAction(id: string, attended: boolean): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  return toActionResult(await run(id, () => finishSurvey(admin.id, id, attended === true ? "COMPLETED" : "NO_SHOW")));
}
