import type { Prisma, ReservationStatus } from "@prisma/client";
import { OCCUPANT_GENDER } from "@/constants/status";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { addDaysIso, dbDateToIso, isoToDbDate, todayIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { RESERVATION_LIMITS, type ReservationData } from "@/lib/validations/reservation";
import { logActivity } from "@/server/services/activity-log";
import { OPEN_LEASE_STATUSES, syncRoomStatus } from "@/server/services/leases";
import { notifyAdmins, notifyUser } from "@/server/services/notifications";
import { RuleError } from "@/server/services/rule-error";

/**
 * Alur reservasi: Menunggu → Disetujui (kamar Dipesan, ditahan s.d. expiresAt) → Jadi Kontrak.
 * Jalur lain: Ditolak, Dibatalkan (tamu / admin), Kedaluwarsa (cron expire-reservations).
 * Reservasi yang masih Menunggu tidak menahan kamar; yang disetujui lebih dulu yang mendapatkannya.
 */
export const OPEN_RESERVATION_STATUSES = ["PENDING", "APPROVED"] as const satisfies ReservationStatus[];

type Tx = Prisma.TransactionClient;

const adminLink = (id: string) => `/admin/reservasi/${id}`;
const GUEST_LINK = "/reservasi";

/** Akhir hari (WIB) sebuah tanggal */
const endOfDay = (iso: string) => new Date(`${iso}T23:59:59+07:00`);

const lockRoom = (tx: Tx, roomId: string) => tx.$queryRaw`SELECT id FROM rooms WHERE id = ${roomId} FOR UPDATE`;

async function nextReservationCode(tx: Tx): Promise<string> {
  const prefix = `RSV-${todayIso().slice(0, 4)}-`;
  const last = await tx.reservation.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" }, // urut teks aman selama nomor ≤ 4 digit per tahun
    select: { code: true },
  });
  const n = last ? Number.parseInt(last.code.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(n + 1).padStart(4, "0")}`;
}

/** Kunci reservasi beserta kamarnya (urutan selalu kamar dulu, agar tidak saling tunggu dengan pembuatan kontrak) */
async function lockReservation(tx: Tx, id: string, userId?: string) {
  const target = await tx.reservation.findUnique({ where: { id }, select: { roomId: true, userId: true } });
  if (!target || (userId && target.userId !== userId)) throw new RuleError("Reservasi tidak ditemukan.");
  await lockRoom(tx, target.roomId);
  await tx.$queryRaw`SELECT id FROM reservations WHERE id = ${id} FOR UPDATE`;
  return tx.reservation.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      code: true,
      status: true,
      fullName: true,
      userId: true,
      roomId: true,
      moveInDate: true,
      room: { select: { code: true, status: true, deletedAt: true } },
    },
  });
}

// ----------------------------------------------------------------------------
//  Tamu
// ----------------------------------------------------------------------------

/** Ajukan reservasi untuk kamar yang tersedia. Satu akun hanya boleh punya satu reservasi yang berjalan. */
export async function createReservation(userId: string, roomId: string, data: ReservationData): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`; // klik ganda → satu reservasi
        const [user, room, terms] = await Promise.all([
          tx.user.findUnique({
            where: { id: userId },
            select: {
              email: true,
              isActive: true,
              leases: { where: { status: { in: [...OPEN_LEASE_STATUSES] } }, select: { id: true }, take: 1 },
              reservations: { where: { status: { in: [...OPEN_RESERVATION_STATUSES] } }, select: { code: true }, take: 1 },
            },
          }),
          tx.room.findFirst({
            where: { id: roomId, deletedAt: null, isPublished: true },
            select: { code: true, status: true, occupantGender: true },
          }),
          tx.termsVersion.findFirst({ where: { isActive: true }, orderBy: { effectiveAt: "desc" }, select: { id: true } }),
        ]);

        if (!user?.isActive) throw new RuleError("Akun Anda tidak aktif. Hubungi pengelola kos.");
        if (user.leases[0]) throw new RuleError("Anda masih punya kontrak yang berjalan. Hubungi pengelola untuk pindah kamar.");
        if (user.reservations[0]) {
          throw new RuleError(`Anda masih punya reservasi ${user.reservations[0].code} yang berjalan. Batalkan dulu untuk memilih kamar lain.`);
        }
        if (!room || room.status !== "AVAILABLE") throw new RuleError("Kamar ini sudah tidak tersedia. Pilih kamar lain di katalog.");
        if (room.occupantGender !== "MIXED" && room.occupantGender !== data.gender) {
          throw new RuleError(`Kamar ${room.code} khusus ${OCCUPANT_GENDER[room.occupantGender].toLowerCase()}.`, "gender");
        }
        if (terms && !data.acceptTerms) throw new RuleError("Setujui Syarat & Ketentuan untuk melanjutkan.", "acceptTerms");

        const reservation = await tx.reservation.create({
          data: {
            code: await nextReservationCode(tx),
            roomId,
            userId,
            fullName: data.fullName,
            email: user.email,
            phone: data.phone,
            gender: data.gender,
            moveInDate: isoToDbDate(data.moveInDate),
            durationMonths: data.durationMonths,
            notes: data.notes || null,
            ...(terms && { termsAcceptance: { create: { termsVersionId: terms.id, userId, email: user.email } } }),
          },
          select: { id: true, code: true },
        });
        await logActivity(
          {
            actorId: userId,
            action: "CREATE",
            entityType: "Reservation",
            entityId: reservation.id,
            description: `${data.fullName} mengajukan reservasi ${reservation.code} untuk kamar ${room.code}`,
          },
          tx,
        );
        await notifyAdmins(
          {
            type: "RESERVATION_SUBMITTED",
            title: "Reservasi baru",
            body: `${data.fullName} · Kamar ${room.code} · masuk ${formatDate(data.moveInDate)}`,
            link: adminLink(reservation.id),
          },
          tx,
        );
        return reservation.id;
      });
    } catch (e) {
      if (isUniqueViolation(e) && attempt < 4) continue; // kode dipakai tamu lain bersamaan
      throw e;
    }
  }
}

/** Tamu membatalkan reservasinya sendiri; kamar yang sudah ditahan kembali tersedia. */
export async function cancelOwnReservation(userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    const r = await lockReservation(tx, id, userId);
    if (r.status !== "PENDING" && r.status !== "APPROVED") throw new RuleError("Reservasi ini sudah tidak berjalan.");
    await tx.reservation.update({ where: { id }, data: { status: "CANCELLED", expiresAt: null } });
    await syncRoomStatus(tx, r.roomId);
    await logActivity(
      {
        actorId: userId,
        action: "CANCEL",
        entityType: "Reservation",
        entityId: id,
        description: `${r.fullName} membatalkan reservasi ${r.code} (kamar ${r.room.code})`,
      },
      tx,
    );
    await notifyAdmins(
      {
        type: "RESERVATION_CANCELLED",
        title: "Reservasi dibatalkan",
        body: `${r.fullName} membatalkan ${r.code} (kamar ${r.room.code})`,
        link: adminLink(id),
      },
      tx,
    );
  });
}

// ----------------------------------------------------------------------------
//  Admin
// ----------------------------------------------------------------------------

/** Setujui: kamar menjadi Dipesan dan ditahan s.d. akhir tanggal `holdUntil`. */
export async function approveReservation(adminId: string, id: string, holdUntil: string) {
  await prisma.$transaction(async (tx) => {
    const r = await lockReservation(tx, id);
    if (r.status !== "PENDING") throw new RuleError("Reservasi ini sudah diproses.");
    if (r.room.deletedAt || r.room.status !== "AVAILABLE") {
      throw new RuleError(`Kamar ${r.room.code} sudah tidak tersedia, jadi reservasi ini tidak bisa disetujui.`);
    }
    const latest = addDaysIso(dbDateToIso(r.moveInDate), RESERVATION_LIMITS.holdAfterMoveInDays);
    if (holdUntil > latest && holdUntil > todayIso()) {
      throw new RuleError(`Paling lama ${formatDate(latest)} (${RESERVATION_LIMITS.holdAfterMoveInDays} hari setelah tanggal masuk).`, "holdUntil");
    }
    const lease = r.userId
      ? await tx.lease.findFirst({
          where: { tenantId: r.userId, status: { in: [...OPEN_LEASE_STATUSES] } },
          select: { contractNumber: true },
        })
      : null;
    if (lease) throw new RuleError(`Pemesan sudah punya kontrak ${lease.contractNumber} yang berjalan.`);

    await tx.reservation.update({
      where: { id },
      data: { status: "APPROVED", reviewedAt: new Date(), expiresAt: endOfDay(holdUntil) },
    });
    await syncRoomStatus(tx, r.roomId);
    await logActivity(
      {
        actorId: adminId,
        action: "APPROVE",
        entityType: "Reservation",
        entityId: id,
        description: `Menyetujui reservasi ${r.code}: ${r.fullName} di kamar ${r.room.code}`,
      },
      tx,
    );
    if (r.userId) {
      await notifyUser(
        r.userId,
        {
          type: "RESERVATION_APPROVED",
          title: "Reservasi disetujui",
          body: `Kamar ${r.room.code} ditahan untuk Anda sampai ${formatDate(holdUntil)}. Hubungi pengelola untuk membuat kontrak.`,
          link: GUEST_LINK,
        },
        tx,
      );
    }
  });
}

/** Tolak yang Menunggu, atau batalkan yang sudah Disetujui (kamar dilepas). Alasan terlihat oleh pemesan. */
export async function declineReservation(adminId: string, id: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    const r = await lockReservation(tx, id);
    if (r.status !== "PENDING" && r.status !== "APPROVED") throw new RuleError("Reservasi ini sudah tidak berjalan.");
    const rejected = r.status === "PENDING";
    await tx.reservation.update({
      where: { id },
      data: { status: rejected ? "REJECTED" : "CANCELLED", reviewedAt: new Date(), rejectionReason: reason, expiresAt: null },
    });
    await syncRoomStatus(tx, r.roomId);
    await logActivity(
      {
        actorId: adminId,
        action: rejected ? "REJECT" : "CANCEL",
        entityType: "Reservation",
        entityId: id,
        description: `${rejected ? "Menolak" : "Membatalkan"} reservasi ${r.code} (${r.fullName}): ${reason}`,
      },
      tx,
    );
    if (r.userId) {
      await notifyUser(
        r.userId,
        {
          type: rejected ? "RESERVATION_REJECTED" : "RESERVATION_CANCELLED",
          title: rejected ? "Reservasi ditolak" : "Reservasi dibatalkan pengelola",
          body: `Kamar ${r.room.code}: ${reason}`,
          link: GUEST_LINK,
        },
        tx,
      );
    }
  });
}

// ----------------------------------------------------------------------------
//  Kontrak
// ----------------------------------------------------------------------------

/** Kunci kamar & tolak jika sedang ditahan reservasi orang lain. Panggil sebelum kamar dipakai kontrak. */
export async function claimRoomForLease(tx: Tx, roomId: string, tenantId: string) {
  await lockRoom(tx, roomId);
  const held = await tx.reservation.findFirst({
    where: { roomId, status: "APPROVED", OR: [{ userId: null }, { userId: { not: tenantId } }] },
    select: { code: true, fullName: true, room: { select: { code: true } } },
  });
  if (held) {
    throw new RuleError(`Kamar ${held.room.code} sedang ditahan untuk reservasi ${held.code} (${held.fullName}).`, "roomId");
  }
}

/**
 * Setelah kontrak dibuat: reservasi penghuni untuk kamar ini menjadi Jadi Kontrak (terhubung ke kontraknya),
 * reservasinya yang lain dibatalkan dan kamarnya dilepas. Dipanggil sebelum syncRoomStatus kamar kontrak.
 */
export async function convertReservations(tx: Tx, lease: { id: string; tenantId: string; roomId: string }) {
  const open = await tx.reservation.findMany({
    where: { userId: lease.tenantId, status: { in: [...OPEN_RESERVATION_STATUSES] } },
    orderBy: { status: "desc" }, // Disetujui didahulukan
    select: { id: true, roomId: true, gender: true },
  });
  const match = open.find((r) => r.roomId === lease.roomId);
  if (match) {
    await tx.reservation.update({ where: { id: match.id }, data: { status: "CONVERTED", expiresAt: null } });
    await tx.lease.update({ where: { id: lease.id }, data: { reservationId: match.id } });
    // Lengkapi profil penghuni baru dengan jenis kelamin dari reservasi
    if (match.gender) {
      await tx.tenantProfile.updateMany({ where: { userId: lease.tenantId, gender: null }, data: { gender: match.gender } });
    }
  }
  for (const other of open.filter((r) => r.id !== match?.id)) {
    await tx.reservation.update({
      where: { id: other.id },
      data: { status: "CANCELLED", expiresAt: null, rejectionReason: "Pemesan sudah membuat kontrak kamar." },
    });
    if (other.roomId !== lease.roomId) await syncRoomStatus(tx, other.roomId);
  }
}

// ----------------------------------------------------------------------------
//  Cron
// ----------------------------------------------------------------------------

/**
 * Cron harian: reservasi Disetujui yang lewat batas waktu → Kedaluwarsa (kamar dilepas),
 * dan reservasi Menunggu yang tanggal masuknya sudah lewat ikut ditutup.
 */
export async function expireReservations(now = new Date(), today = todayIso()) {
  const due = await prisma.reservation.findMany({
    where: {
      OR: [
        { status: "APPROVED", expiresAt: { lt: now } },
        { status: "PENDING", moveInDate: { lt: isoToDbDate(today) } },
      ],
    },
    select: { id: true, code: true },
  });

  const expired: string[] = [];
  const failed: string[] = [];
  for (const { id, code } of due) {
    try {
      const done = await prisma.$transaction(async (tx) => {
        const r = await lockReservation(tx, id);
        if (r.status !== "PENDING" && r.status !== "APPROVED") return false; // baru saja diproses admin
        const wasApproved = r.status === "APPROVED";
        await tx.reservation.update({ where: { id }, data: { status: "EXPIRED" } });
        await syncRoomStatus(tx, r.roomId);
        const body = wasApproved
          ? `Batas waktu ${r.code} habis, kamar ${r.room.code} kembali tersedia.`
          : `${r.code} (kamar ${r.room.code}) ditutup karena tanggal masuknya sudah lewat.`;
        const input = { type: "RESERVATION_EXPIRED", title: "Reservasi kedaluwarsa", body };
        if (r.userId) await notifyUser(r.userId, { ...input, link: GUEST_LINK }, tx);
        await notifyAdmins({ ...input, body: `${r.fullName}: ${body}`, link: adminLink(id) }, tx);
        return true;
      });
      if (done) expired.push(code);
    } catch (e) {
      console.error(`[cron] reservasi ${code} gagal:`, e);
      failed.push(code);
    }
  }
  return { expired, failed };
}
