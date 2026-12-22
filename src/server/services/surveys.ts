import type { Prisma, SurveyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { wibDateIso, wibTime } from "@/lib/utils/date";
import { slotLabel, slotToDate, type SurveyData, type SurveyScheduleValues } from "@/lib/validations/survey";
import { logActivity } from "@/server/services/activity-log";
import { notifyAdmins, notifyUser } from "@/server/services/notifications";
import { RuleError } from "@/server/services/rule-error";

/**
 * Alur janji survey: Diajukan → Dikonfirmasi → Selesai / Tidak Hadir (atau Dibatalkan).
 * Satu jam hanya untuk satu kunjungan. Janji yang waktunya sudah lewat tidak lagi menghalangi janji baru.
 */
export const OPEN_SURVEY_STATUSES = ["REQUESTED", "CONFIRMED"] as const satisfies SurveyStatus[];

type Tx = Prisma.TransactionClient;

const ADMIN_LINK = "/admin/survey";
const GUEST_LINK = "/survey";

const isOpen = (status: SurveyStatus) => status === "REQUESTED" || status === "CONFIRMED";
const label = (at: Date) => slotLabel(wibDateIso(at), wibTime(at));

/** Semua perubahan jadwal antre di kunci ini, agar dua orang tidak mendapat jam yang sama */
const lockSchedule = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('survey-schedule'))`;

async function requireFreeSlot(tx: Tx, at: Date, exceptId?: string) {
  const taken = await tx.surveyAppointment.findFirst({
    where: { scheduledAt: at, status: { in: [...OPEN_SURVEY_STATUSES] }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { id: true },
  });
  if (taken) throw new RuleError("Jam ini sudah dipesan orang lain. Pilih jam lain.", "time");
}

async function lockSurvey(tx: Tx, id: string, userId?: string) {
  await tx.$queryRaw`SELECT id FROM survey_appointments WHERE id = ${id} FOR UPDATE`;
  const survey = await tx.surveyAppointment.findUnique({ where: { id }, include: { room: { select: { code: true } } } });
  if (!survey || (userId && survey.userId !== userId)) throw new RuleError("Janji survey tidak ditemukan.");
  if (!isOpen(survey.status)) throw new RuleError("Janji survey ini sudah tidak berjalan.");
  return survey;
}

/** Tamu membuat janji. Satu akun hanya boleh punya satu janji mendatang. */
export async function createSurvey(userId: string, data: SurveyData): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await lockSchedule(tx);
    const [user, room] = await Promise.all([
      tx.user.findUnique({
        where: { id: userId },
        select: {
          email: true,
          isActive: true,
          surveyAppointments: {
            where: { status: { in: [...OPEN_SURVEY_STATUSES] }, scheduledAt: { gt: new Date() } },
            select: { id: true },
            take: 1,
          },
        },
      }),
      data.roomId
        ? tx.room.findFirst({
            where: { id: data.roomId, deletedAt: null, isPublished: true, status: "AVAILABLE" },
            select: { code: true },
          })
        : null,
    ]);
    if (!user?.isActive) throw new RuleError("Akun Anda tidak aktif. Hubungi pengelola kos.");
    if (user.surveyAppointments[0]) throw new RuleError("Anda masih punya janji survey. Batalkan dulu untuk membuat yang baru.");
    if (data.roomId && !room) throw new RuleError("Kamar ini sudah tidak tersedia. Pilih kamar lain.", "roomId");

    const scheduledAt = slotToDate(data.date, data.time);
    await requireFreeSlot(tx, scheduledAt);
    const survey = await tx.surveyAppointment.create({
      data: {
        userId,
        roomId: data.roomId || null,
        fullName: data.fullName,
        email: user.email,
        phone: data.phone,
        scheduledAt,
        notes: data.notes || null,
      },
      select: { id: true },
    });
    const target = room ? `kamar ${room.code}` : "belum memilih kamar";
    await logActivity(
      {
        actorId: userId,
        action: "CREATE",
        entityType: "SurveyAppointment",
        entityId: survey.id,
        description: `${data.fullName} mengajukan survey (${target}) pada ${label(scheduledAt)}`,
      },
      tx,
    );
    await notifyAdmins(
      { type: "SURVEY_REQUESTED", title: "Janji survey baru", body: `${data.fullName} · ${target} · ${label(scheduledAt)}`, link: ADMIN_LINK },
      tx,
    );
    return survey.id;
  });
}

/** Tamu membatalkan janjinya sendiri */
export async function cancelOwnSurvey(userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    const s = await lockSurvey(tx, id, userId);
    if (s.scheduledAt <= new Date()) throw new RuleError("Waktu kunjungan sudah lewat, janji tidak bisa dibatalkan.");
    await tx.surveyAppointment.update({ where: { id }, data: { status: "CANCELLED", adminNote: null } });
    await logActivity(
      {
        actorId: userId,
        action: "CANCEL",
        entityType: "SurveyAppointment",
        entityId: id,
        description: `${s.fullName} membatalkan survey ${label(s.scheduledAt)}`,
      },
      tx,
    );
    await notifyAdmins(
      { type: "SURVEY_CANCELLED", title: "Janji survey dibatalkan", body: `${s.fullName} · ${label(s.scheduledAt)}`, link: ADMIN_LINK },
      tx,
    );
  });
}

/** Admin mengonfirmasi, sekaligus bisa menggeser jadwalnya. Juga dipakai untuk mengubah jadwal yang sudah dikonfirmasi. */
export async function scheduleSurvey(adminId: string, id: string, data: SurveyScheduleValues) {
  await prisma.$transaction(async (tx) => {
    await lockSchedule(tx);
    const s = await lockSurvey(tx, id);
    const scheduledAt = slotToDate(data.date, data.time);
    await requireFreeSlot(tx, scheduledAt, id);
    const moved = scheduledAt.getTime() !== s.scheduledAt.getTime();

    await tx.surveyAppointment.update({
      where: { id },
      data: { status: "CONFIRMED", scheduledAt, adminNote: data.note || null },
    });
    await logActivity(
      {
        actorId: adminId,
        action: "UPDATE",
        entityType: "SurveyAppointment",
        entityId: id,
        description: `${moved ? "Mengubah jadwal" : "Mengonfirmasi"} survey ${s.fullName}: ${label(scheduledAt)}`,
      },
      tx,
    );
    if (s.userId) {
      await notifyUser(
        s.userId,
        {
          type: "SURVEY_CONFIRMED",
          title: moved ? "Jadwal survey diubah" : "Janji survey dikonfirmasi",
          body: [label(scheduledAt), data.note].filter(Boolean).join(" · "),
          link: GUEST_LINK,
        },
        tx,
      );
    }
  });
}

/** Admin membatalkan; alasan terlihat oleh tamu */
export async function declineSurvey(adminId: string, id: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    const s = await lockSurvey(tx, id);
    await tx.surveyAppointment.update({ where: { id }, data: { status: "CANCELLED", adminNote: reason } });
    await logActivity(
      {
        actorId: adminId,
        action: "CANCEL",
        entityType: "SurveyAppointment",
        entityId: id,
        description: `Membatalkan survey ${s.fullName} ${label(s.scheduledAt)}: ${reason}`,
      },
      tx,
    );
    if (s.userId) {
      await notifyUser(
        s.userId,
        { type: "SURVEY_CANCELLED", title: "Janji survey dibatalkan pengelola", body: `${label(s.scheduledAt)}: ${reason}`, link: GUEST_LINK },
        tx,
      );
    }
  });
}

/** Admin mencatat hasil kunjungan setelah waktunya tiba */
export async function finishSurvey(adminId: string, id: string, result: "COMPLETED" | "NO_SHOW") {
  await prisma.$transaction(async (tx) => {
    const s = await lockSurvey(tx, id);
    if (s.scheduledAt > new Date()) throw new RuleError("Waktu kunjungan belum tiba.");
    await tx.surveyAppointment.update({ where: { id }, data: { status: result } });
    await logActivity(
      {
        actorId: adminId,
        action: "UPDATE",
        entityType: "SurveyAppointment",
        entityId: id,
        description: `Survey ${s.fullName} ${label(s.scheduledAt)}: ${result === "COMPLETED" ? "selesai" : "tidak hadir"}`,
      },
      tx,
    );
  });
}
