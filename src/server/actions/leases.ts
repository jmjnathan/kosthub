"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { OCCUPANT_GENDER } from "@/constants/status";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { dbDateToIso, isoToDbDate, leaseEndIso, todayIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  endLeaseSchema,
  leaseSchema,
  type EndLeaseValues,
  type LeaseData,
  type LeaseFormValues,
} from "@/lib/validations/lease";
import { logActivity } from "@/server/services/activity-log";
import { claimRoomForLease, convertReservations } from "@/server/services/reservations";
import { RuleError } from "@/server/services/rule-error";
import {
  OPEN_LEASE_STATUSES,
  UNSETTLED_DEPOSIT,
  nextContractNumber,
  settleDepositStatus,
  syncRoomStatus,
} from "@/server/services/leases";
import type { ActionResult, FieldErrors, FormResult } from "@/types/action";

type LeaseResult = FormResult<LeaseFormValues>;

/** Kamar sedang ditahan reservasi orang lain → pesan di isian Kamar */
const roomHeldResult = (e: RuleError): LeaseResult => ({ ok: false, fieldErrors: { roomId: e.message } });

function revalidateLeases() {
  revalidatePath("/admin", "layout"); // kontrak, penghuni, kamar (status & nama penghuni), dashboard
  revalidatePath("/portal", "layout"); // beranda penghuni menampilkan kontrak aktif
  revalidatePath("/"); // katalog hanya menampilkan kamar Tersedia
}

const isOpen = (status: string) => (OPEN_LEASE_STATUSES as readonly string[]).includes(status);

type CurrentLease = { id: string; tenantId: string; roomId: string; status: string; startDate: Date };

/**
 * Validasi + cek penghuni & kamar: masih tersedia, tidak dipakai kontrak berjalan lain, cocok putra/putri.
 * Kontrak Aktif: penghuni, kamar, dan tanggal mulai dikunci ke nilai tersimpan.
 */
async function prepareLease(
  input: LeaseFormValues,
  current?: CurrentLease,
): Promise<{ data: LeaseData; tenant: { id: string; name: string; isGuest: boolean } } | { fail: LeaseResult }> {
  const parsed = leaseSchema.safeParse(input);
  if (!parsed.success) return { fail: { ok: false, fieldErrors: firstFieldErrors(parsed.error) } };
  const data = parsed.data;
  if (current?.status === "ACTIVE") {
    data.tenantId = current.tenantId;
    data.roomId = current.roomId;
    data.startDate = dbDateToIso(current.startDate);
  }

  const otherOpen = {
    where: { status: { in: [...OPEN_LEASE_STATUSES] }, ...(current && { NOT: { id: current.id } }) },
    select: { contractNumber: true },
    take: 1,
  } satisfies Prisma.LeaseFindManyArgs;

  const [tenant, room] = await Promise.all([
    prisma.user.findUnique({
      where: { id: data.tenantId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        isActive: true,
        tenantProfile: { select: { gender: true } },
        leases: otherOpen,
      },
    }),
    prisma.room.findUnique({
      where: { id: data.roomId },
      select: { id: true, code: true, status: true, deletedAt: true, occupantGender: true, leases: otherOpen },
    }),
  ]);

  const errors: FieldErrors<LeaseFormValues> = {};
  const keepsTenant = tenant?.id === current?.tenantId;
  const keepsRoom = room?.id === current?.roomId;

  if (!tenant || (tenant.role !== "TENANT" && tenant.role !== "GUEST") || (!tenant.isActive && !keepsTenant)) {
    errors.tenantId = "Penghuni tidak valid atau akunnya nonaktif.";
  } else if (tenant.leases[0]) {
    errors.tenantId = `Penghuni ini masih punya kontrak ${tenant.leases[0].contractNumber} yang berjalan.`;
  }

  if (!room || (room.deletedAt && !keepsRoom)) {
    errors.roomId = "Kamar tidak ditemukan atau sudah dihapus.";
  } else if (room.status === "MAINTENANCE" && !keepsRoom) {
    errors.roomId = `Kamar ${room.code} sedang dalam perbaikan.`;
  } else if (room.leases[0]) {
    errors.roomId = `Kamar ${room.code} sudah dipakai kontrak ${room.leases[0].contractNumber}.`;
  } else {
    const gender = tenant?.tenantProfile?.gender;
    if (gender && room.occupantGender !== "MIXED" && room.occupantGender !== gender) {
      errors.roomId = `Kamar ${room.code} khusus ${OCCUPANT_GENDER[room.occupantGender].toLowerCase()}.`;
    }
  }

  if (Object.keys(errors).length > 0 || !tenant) return { fail: { ok: false, fieldErrors: errors } };
  return {
    data,
    tenant: { id: tenant.id, name: tenant.name ?? tenant.username ?? "-", isGuest: tenant.role === "GUEST" },
  };
}

/**
 * Kolom ketentuan sewa yang sama untuk buat & ubah.
 * `paidThrough` = tanggal akhir tersimpan kontrak aktif yang diperpanjang otomatis: tanggal akhir
 * tidak dimundurkan, agar perpanjangan dari pembayaran yang sudah masuk tidak hilang saat kontrak diubah.
 */
const termColumns = (data: LeaseData, paidThrough?: Date) => {
  const endIso = leaseEndIso(data.startDate, data.durationMonths);
  const keep = paidThrough && data.autoRenew && dbDateToIso(paidThrough) > endIso;
  return {
    durationMonths: data.durationMonths,
    endDate: keep ? paidThrough : isoToDbDate(endIso),
    monthlyRent: data.monthlyRent,
    billingDay: data.billingDay,
    gracePeriodDays: data.gracePeriodDays,
    lateFeeType: data.lateFeeType,
    lateFeeAmount: data.lateFeeAmount,
    lateFeeMax: data.lateFeeMax,
    autoRenew: data.autoRenew,
    notes: data.notes || null,
  };
};

/** Akun tamu yang dibuatkan kontrak naik menjadi Penghuni (bisa membuka Portal Penghuni) */
async function promoteGuest(tx: Prisma.TransactionClient, userId: string) {
  await tx.user.update({
    where: { id: userId },
    data: { role: "TENANT", tenantProfile: { upsert: { create: {}, update: {} } } },
  });
}

const contractNumberTaken = (e: unknown) =>
  isUniqueViolation(e) && String((e as { meta?: { target?: unknown } }).meta?.target ?? "").includes("contractNumber");

/**
 * Buat kontrak baru. Tanggal mulai hari ini atau sebelumnya → langsung Aktif (kamar Terisi);
 * tanggal mulai nanti → Menunggu (kamar Dipesan) sampai diaktifkan.
 */
export async function createLeaseAction(input: LeaseFormValues): Promise<LeaseResult> {
  const admin = await requireRole("ADMIN");
  const prepared = await prepareLease(input);
  if ("fail" in prepared) return prepared.fail;
  const { data, tenant } = prepared;
  const status = data.startDate <= todayIso() ? "ACTIVE" : "PENDING";

  for (let attempt = 0; ; attempt++) {
    try {
      const lease = await prisma.$transaction(async (tx) => {
        await claimRoomForLease(tx, data.roomId, data.tenantId);
        const contractNumber = await nextContractNumber(tx);
        const created = await tx.lease.create({
          data: {
            contractNumber,
            tenantId: data.tenantId,
            roomId: data.roomId,
            startDate: isoToDbDate(data.startDate),
            status,
            ...termColumns(data),
            ...(data.depositAmount && {
              deposit: {
                create: {
                  amount: data.depositAmount,
                  status: data.depositReceived ? "HELD" : "UNPAID",
                  receivedAt: data.depositReceived ? new Date() : null,
                },
              },
            }),
          },
          select: { id: true, contractNumber: true, room: { select: { code: true } } },
        });
        if (tenant.isGuest) await promoteGuest(tx, tenant.id);
        await convertReservations(tx, { id: created.id, tenantId: data.tenantId, roomId: data.roomId });
        await syncRoomStatus(tx, data.roomId);
        await logActivity(
          {
            actorId: admin.id,
            action: "CREATE",
            entityType: "Lease",
            entityId: created.id,
            description: `Membuat kontrak ${created.contractNumber}: ${tenant.name} di kamar ${created.room.code}`,
          },
          tx,
        );
        return created;
      });

      revalidateLeases();
      return { ok: true, id: lease.id };
    } catch (e) {
      if (e instanceof RuleError) return roomHeldResult(e);
      if (contractNumberTaken(e) && attempt < 2) continue; // admin lain menyimpan bersamaan
      throw e;
    }
  }
}

/** Ubah ketentuan kontrak Menunggu/Aktif. Penghuni & kamar hanya bisa diganti selama Menunggu. */
export async function updateLeaseAction(leaseId: string, input: LeaseFormValues): Promise<LeaseResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.lease.findUnique({
    where: { id: leaseId },
    select: {
      id: true,
      contractNumber: true,
      tenantId: true,
      roomId: true,
      status: true,
      startDate: true,
      endDate: true,
      deposit: { select: { status: true, receivedAt: true } },
    },
  });
  if (!current) return { ok: false, error: "Kontrak tidak ditemukan." };
  if (!isOpen(current.status)) return { ok: false, error: "Kontrak yang sudah selesai tidak bisa diubah." };

  const prepared = await prepareLease(input, current);
  if ("fail" in prepared) return prepared.fail;
  const { data, tenant } = prepared;

  const deposit = current.deposit;
  const depositSettled = !!deposit && !(UNSETTLED_DEPOSIT as readonly string[]).includes(deposit.status);
  const depositData = {
    amount: data.depositAmount ?? 0,
    status: data.depositReceived ? ("HELD" as const) : ("UNPAID" as const),
    // Tanggal terima lama dipertahankan jika deposit memang sudah diterima sebelumnya
    receivedAt: data.depositReceived ? (deposit?.status === "HELD" ? deposit.receivedAt : new Date()) : null,
  };

  const save = prisma.$transaction(async (tx) => {
    if (data.roomId !== current.roomId) await claimRoomForLease(tx, data.roomId, data.tenantId);
    await tx.lease.update({
      where: { id: leaseId },
      data: {
        tenantId: data.tenantId,
        roomId: data.roomId,
        startDate: isoToDbDate(data.startDate),
        ...termColumns(data, current.status === "ACTIVE" ? current.endDate : undefined),
      },
    });

    if (!depositSettled) {
      if (data.depositAmount) {
        await tx.deposit.upsert({ where: { leaseId }, create: { leaseId, ...depositData }, update: depositData });
      } else if (deposit) {
        await tx.deposit.delete({ where: { leaseId } }); // kontrak tanpa deposit
      }
    }

    if (tenant.isGuest) await promoteGuest(tx, tenant.id);
    await syncRoomStatus(tx, data.roomId);
    if (data.roomId !== current.roomId) await syncRoomStatus(tx, current.roomId);

    await logActivity(
      {
        actorId: admin.id,
        action: "UPDATE",
        entityType: "Lease",
        entityId: leaseId,
        description: `Mengubah kontrak ${current.contractNumber}`,
      },
      tx,
    );
  });
  try {
    await save;
  } catch (e) {
    if (e instanceof RuleError) return roomHeldResult(e);
    throw e;
  }

  revalidateLeases();
  return { ok: true, id: leaseId };
}

/** Hapus kontrak yang salah input: hanya yang masih Menunggu, belum ada tagihan & deposit belum diterima. */
export async function deleteLeaseAction(leaseId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const lease = await prisma.lease.findUnique({
    where: { id: leaseId },
    select: {
      contractNumber: true,
      status: true,
      roomId: true,
      deposit: { select: { status: true } },
      _count: { select: { invoices: true } },
    },
  });
  if (!lease) return { ok: false, error: "Kontrak tidak ditemukan." };

  const n = lease.contractNumber;
  if (lease.status === "ACTIVE") return { ok: false, error: `Kontrak ${n} sedang aktif. Gunakan Akhiri Kontrak.` };
  if (lease.status !== "PENDING") {
    return { ok: false, error: `Kontrak ${n} sudah selesai dan disimpan sebagai riwayat, jadi tidak bisa dihapus.` };
  }
  if (lease._count.invoices > 0 || lease.deposit?.status === "HELD") {
    return {
      ok: false,
      error: `Kontrak ${n} sudah punya tagihan atau deposit yang diterima. Gunakan Batalkan Kontrak agar riwayatnya tersimpan.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.lease.delete({ where: { id: leaseId } });
    await syncRoomStatus(tx, lease.roomId);
    await logActivity(
      { actorId: admin.id, action: "DELETE", entityType: "Lease", entityId: leaseId, description: `Menghapus kontrak ${n}` },
      tx,
    );
  });

  revalidateLeases();
  return { ok: true };
}

/** Kontrak Menunggu → Aktif (penghuni sudah masuk). Kamar menjadi Terisi. */
export async function activateLeaseAction(leaseId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const lease = await prisma.lease.findUnique({
    where: { id: leaseId },
    select: { contractNumber: true, status: true, roomId: true, tenantId: true },
  });
  if (!lease) return { ok: false, error: "Kontrak tidak ditemukan." };
  if (lease.status !== "PENDING") return { ok: false, error: `Kontrak ${lease.contractNumber} tidak berstatus Menunggu.` };

  const clash = await prisma.lease.findFirst({
    where: {
      status: "ACTIVE",
      NOT: { id: leaseId },
      OR: [{ roomId: lease.roomId }, { tenantId: lease.tenantId }],
    },
    select: { contractNumber: true },
  });
  if (clash) {
    return { ok: false, error: `Kamar atau penghuni masih terikat kontrak aktif ${clash.contractNumber}.` };
  }

  await prisma.$transaction(async (tx) => {
    await tx.lease.update({ where: { id: leaseId }, data: { status: "ACTIVE" } });
    await syncRoomStatus(tx, lease.roomId);
    await logActivity(
      {
        actorId: admin.id,
        action: "ACTIVATE",
        entityType: "Lease",
        entityId: leaseId,
        description: `Mengaktifkan kontrak ${lease.contractNumber}`,
      },
      tx,
    );
  });

  revalidateLeases();
  return { ok: true };
}

/**
 * Akhiri kontrak Aktif (Selesai / Diputus) atau batalkan kontrak Menunggu.
 * Kamar kembali Tersedia; deposit bisa langsung diselesaikan (dikembalikan / dipotong / hangus).
 */
export async function endLeaseAction(leaseId: string, input: EndLeaseValues): Promise<FormResult<EndLeaseValues>> {
  const admin = await requireRole("ADMIN");
  const parsed = endLeaseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const lease = await prisma.lease.findUnique({
    where: { id: leaseId },
    select: {
      contractNumber: true,
      status: true,
      roomId: true,
      startDate: true,
      deposit: { select: { amount: true, status: true } },
    },
  });
  if (!lease) return { ok: false, error: "Kontrak tidak ditemukan." };
  if (!isOpen(lease.status)) return { ok: false, error: `Kontrak ${lease.contractNumber} sudah berakhir.` };
  if (lease.status === "PENDING" && data.outcome !== "TERMINATED") {
    return { ok: false, error: "Kontrak yang belum aktif hanya bisa dibatalkan." };
  }

  const startIso = dbDateToIso(lease.startDate);
  if (data.moveOutDate > todayIso()) {
    return { ok: false, fieldErrors: { moveOutDate: "Tanggal tidak boleh setelah hari ini." } };
  }
  if (lease.status === "ACTIVE" && data.moveOutDate < startIso) {
    return { ok: false, fieldErrors: { moveOutDate: `Tanggal keluar tidak boleh sebelum mulai kontrak (${formatDate(startIso)}).` } };
  }

  const deposit = lease.deposit;
  const settle = data.settleDeposit && deposit?.status === "HELD";
  if (settle && data.depositDeduction > deposit.amount) {
    return { ok: false, fieldErrors: { depositDeduction: "Potongan tidak boleh melebihi nominal deposit." } };
  }

  const label = data.outcome === "ENDED" ? "Mengakhiri" : lease.status === "PENDING" ? "Membatalkan" : "Memutus";
  await prisma.$transaction(async (tx) => {
    await tx.lease.update({
      where: { id: leaseId },
      data: {
        status: data.outcome,
        terminatedAt: isoToDbDate(data.moveOutDate),
        terminationReason: data.reason || null,
        autoRenew: false,
      },
    });
    if (settle) {
      await tx.deposit.update({
        where: { leaseId },
        data: {
          status: settleDepositStatus(deposit.amount, data.depositDeduction),
          deductionAmount: data.depositDeduction,
          deductionNote: data.depositNote || null,
          refundedAmount: Math.max(deposit.amount - data.depositDeduction, 0),
          settledAt: new Date(),
        },
      });
    }
    await syncRoomStatus(tx, lease.roomId);
    await logActivity(
      {
        actorId: admin.id,
        action: data.outcome === "ENDED" ? "END" : "TERMINATE",
        entityType: "Lease",
        entityId: leaseId,
        description: `${label} kontrak ${lease.contractNumber}${data.reason ? `: ${data.reason}` : ""}`,
      },
      tx,
    );
  });

  revalidateLeases();
  return { ok: true, id: leaseId };
}
