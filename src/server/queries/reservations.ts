import type { Gender, ReservationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { dbDateToIso, wibDateIso } from "@/lib/utils/date";
import { roomPrice } from "@/server/queries/rooms";
import { OPEN_LEASE_STATUSES } from "@/server/services/leases";
import { OPEN_RESERVATION_STATUSES } from "@/server/services/reservations";

/** Data yang dipakai tombol Setujui / Tolak / Batalkan / Buat Kontrak (tabel & halaman detail) */
export type ReservationActionTarget = {
  id: string;
  code: string;
  status: ReservationStatus;
  fullName: string;
  roomCode: string;
  /** "YYYY-MM-DD" */
  moveInDate: string;
};

export type ReservationRow = ReservationActionTarget & {
  phone: string;
  email: string;
  durationMonths: number;
  /** Batas kamar ditahan, "YYYY-MM-DD" (WIB) */
  holdUntil: string | null;
  createdAt: string;
};

const STATUS_ORDER: Record<ReservationStatus, number> = {
  PENDING: 0,
  APPROVED: 1,
  CONVERTED: 2,
  REJECTED: 2,
  CANCELLED: 2,
  EXPIRED: 2,
};

/** Menunggu paling atas (terlama dulu), lalu Disetujui, lalu riwayat terbaru */
export async function getReservationRows(): Promise<ReservationRow[]> {
  const rows = await prisma.reservation.findMany({
    orderBy: { createdAt: "desc" },
    include: { room: { select: { code: true } } },
  });
  return rows
    .map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      fullName: r.fullName,
      phone: r.phone,
      email: r.email,
      roomCode: r.room.code,
      moveInDate: dbDateToIso(r.moveInDate),
      durationMonths: r.durationMonths,
      holdUntil: r.expiresAt ? wibDateIso(r.expiresAt) : null,
      createdAt: r.createdAt.toISOString(),
    }))
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.status === "PENDING" ? a.createdAt.localeCompare(b.createdAt) : 0),
    );
}

export async function getReservationDetail(id: string) {
  const r = await prisma.reservation.findUnique({
    where: { id },
    include: {
      room: { select: { id: true, code: true, status: true, priceOverride: true, roomType: { select: { name: true, basePrice: true } } } },
      user: { select: { id: true, username: true, role: true } },
      lease: { select: { id: true, contractNumber: true } },
      termsAcceptance: { select: { acceptedAt: true, termsVersion: { select: { version: true } } } },
    },
  });
  if (!r) return null;
  // Reservasi lain yang masih menunggu untuk kamar yang sama
  const competitors = OPEN_RESERVATION_STATUSES.includes(r.status as (typeof OPEN_RESERVATION_STATUSES)[number])
    ? await prisma.reservation.count({ where: { roomId: r.roomId, status: "PENDING", NOT: { id } } })
    : 0;
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    fullName: r.fullName,
    email: r.email,
    phone: r.phone,
    gender: r.gender,
    roomCode: r.room.code,
    moveInDate: dbDateToIso(r.moveInDate),
    durationMonths: r.durationMonths,
    notes: r.notes,
    holdUntil: r.expiresAt ? wibDateIso(r.expiresAt) : null,
    reviewedAt: r.reviewedAt?.toISOString() ?? null,
    reason: r.rejectionReason,
    createdAt: r.createdAt.toISOString(),
    room: { status: r.room.status, typeName: r.room.roomType.name, price: roomPrice(r.room) },
    username: r.user?.username ?? null,
    lease: r.lease,
    terms: r.termsAcceptance && {
      version: r.termsAcceptance.termsVersion.version,
      acceptedAt: r.termsAcceptance.acceptedAt.toISOString(),
    },
    competitors,
  };
}

/** Isian awal form kontrak dari reservasi yang disetujui (?reservasi=<id>); null jika tidak berlaku lagi */
export async function getReservationForLease(id: string) {
  const r = await prisma.reservation.findFirst({ where: { id, status: "APPROVED" } });
  if (!r?.userId) return null;
  return {
    code: r.code,
    tenantId: r.userId,
    roomId: r.roomId,
    startDate: dbDateToIso(r.moveInDate),
    durationMonths: r.durationMonths,
  };
}

// ----------------------------------------------------------------------------
//  Tamu
// ----------------------------------------------------------------------------

export type MyReservation = {
  id: string;
  code: string;
  status: ReservationStatus;
  roomTitle: string;
  moveInDate: string;
  durationMonths: number;
  holdUntil: string | null;
  reason: string | null;
};

export async function getMyReservations(userId: string): Promise<MyReservation[]> {
  const rows = await prisma.reservation.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { room: { select: { code: true, roomType: { select: { name: true } } } } },
  });
  return rows.map((r) => ({
    id: r.id,
    code: r.code,
    status: r.status,
    roomTitle: `Kamar ${r.room.code} · ${r.room.roomType.name}`,
    moveInDate: dbDateToIso(r.moveInDate),
    durationMonths: r.durationMonths,
    holdUntil: r.status === "APPROVED" && r.expiresAt ? wibDateIso(r.expiresAt) : null,
    reason: r.rejectionReason,
  }));
}

export type ActiveTerms = { version: string; title: string; content: string };

/** Data form reservasi: isian awal dari akun, S&K yang berlaku, dan alasan jika belum boleh memesan */
export async function getReservationFormData(userId: string) {
  const [user, terms] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        name: true,
        phone: true,
        tenantProfile: { select: { gender: true } },
        leases: { where: { status: { in: [...OPEN_LEASE_STATUSES] } }, select: { id: true }, take: 1 },
        reservations: { where: { status: { in: [...OPEN_RESERVATION_STATUSES] } }, select: { code: true }, take: 1 },
      },
    }),
    prisma.termsVersion.findFirst({
      where: { isActive: true },
      orderBy: { effectiveAt: "desc" },
      select: { version: true, title: true, content: true },
    }),
  ]);
  const blocked = user.leases[0]
    ? "Anda masih punya kontrak yang berjalan. Hubungi pengelola jika ingin pindah kamar."
    : user.reservations[0]
      ? `Reservasi ${user.reservations[0].code} masih berjalan. Batalkan dulu jika ingin memilih kamar lain.`
      : null;
  return {
    account: { fullName: user.name ?? "", phone: user.phone ?? "", gender: (user.tenantProfile?.gender ?? null) as Gender | null },
    terms: terms satisfies ActiveTerms | null,
    blocked,
  };
}
