import type { SurveyAppointment, SurveyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { wibDateIso, wibTime } from "@/lib/utils/date";
import { slotKey } from "@/lib/validations/survey";
import { OPEN_SURVEY_STATUSES } from "@/server/services/surveys";

export type SurveyRow = {
  id: string;
  status: SurveyStatus;
  fullName: string;
  phone: string;
  email: string | null;
  roomCode: string | null;
  /** "2026-12-24T09:00" (WIB) untuk pengurutan */
  slot: string;
  date: string;
  time: string;
  /** Waktu kunjungan sudah tiba / lewat */
  isPast: boolean;
  notes: string | null;
  adminNote: string | null;
};

type WithRoom = SurveyAppointment & { room: { code: string } | null };

const toRow = (s: WithRoom, now: Date): SurveyRow => ({
  id: s.id,
  status: s.status,
  fullName: s.fullName,
  phone: s.phone,
  email: s.email,
  roomCode: s.room?.code ?? null,
  slot: slotKey(s.scheduledAt),
  date: wibDateIso(s.scheduledAt),
  time: wibTime(s.scheduledAt),
  isPast: s.scheduledAt <= now,
  notes: s.notes,
  adminNote: s.adminNote,
});

export const isOpenSurvey = (s: { status: SurveyStatus }) => s.status === "REQUESTED" || s.status === "CONFIRMED";

/** Yang masih berjalan paling atas (terdekat dulu), lalu riwayat terbaru */
export async function getSurveyRows(): Promise<SurveyRow[]> {
  const now = new Date();
  const rows = await prisma.surveyAppointment.findMany({
    orderBy: { scheduledAt: "desc" },
    include: { room: { select: { code: true } } },
  });
  const all = rows.map((s) => toRow(s, now));
  return [...all.filter(isOpenSurvey).reverse(), ...all.filter((s) => !isOpenSurvey(s))];
}

export async function getMySurveys(userId: string): Promise<SurveyRow[]> {
  const now = new Date();
  const rows = await prisma.surveyAppointment.findMany({
    where: { userId },
    orderBy: { scheduledAt: "desc" },
    include: { room: { select: { code: true } } },
  });
  return rows.map((s) => toRow(s, now));
}

/** Slot mendatang yang sudah terisi, mis. ["2026-12-24T09:00"] (tanpa data pemesannya) */
export async function getBookedSlots(): Promise<string[]> {
  const rows = await prisma.surveyAppointment.findMany({
    where: { status: { in: [...OPEN_SURVEY_STATUSES] }, scheduledAt: { gt: new Date() } },
    select: { scheduledAt: true },
  });
  return rows.map((s) => slotKey(s.scheduledAt));
}

export async function getSurveyFormData(userId: string) {
  const [user, rooms, booked] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        name: true,
        phone: true,
        surveyAppointments: {
          where: { status: { in: [...OPEN_SURVEY_STATUSES] }, scheduledAt: { gt: new Date() } },
          select: { id: true },
          take: 1,
        },
      },
    }),
    prisma.room.findMany({
      where: { deletedAt: null, isPublished: true, status: "AVAILABLE" },
      orderBy: { code: "asc" },
      select: { id: true, code: true, roomType: { select: { name: true } } },
    }),
    getBookedSlots(),
  ]);
  return {
    account: { fullName: user.name ?? "", phone: user.phone ?? "" },
    rooms: rooms.map((r) => ({ value: r.id, label: `Kamar ${r.code} · ${r.roomType.name}` })),
    booked,
    hasUpcoming: user.surveyAppointments.length > 0,
  };
}
