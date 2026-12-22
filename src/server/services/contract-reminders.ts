import type { Prisma, ReminderType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDaysIso, daysBetween, dbDateToIso, isoToDbDate, todayIso } from "@/lib/utils/date";
import { formatDate } from "@/lib/utils/format";
import { notifyAdmins, notifyUser } from "@/server/services/notifications";

/** Tahap pengingat, dari yang paling dekat ke tanggal akhir. `daysBefore` -1 = sehari setelah berakhir. */
const STAGES: { type: ReminderType; daysBefore: number }[] = [
  { type: "CONTRACT_ENDED", daysBefore: -1 },
  { type: "DAYS_1_BEFORE_END", daysBefore: 1 },
  { type: "DAYS_7_BEFORE_END", daysBefore: 7 },
  { type: "DAYS_14_BEFORE_END", daysBefore: 14 },
  { type: "DAYS_30_BEFORE_END", daysBefore: 30 },
];

/**
 * Tahap yang berlaku hari ini + tanggal jadwalnya; null = belum waktunya.
 * Hanya tahap terbaru yang dipilih, jadi cron yang sempat terlewat tidak mengirim beberapa pengingat sekaligus.
 */
export function reminderStage(startIso: string, endIso: string, today: string) {
  const daysLeft = daysBetween(today, endIso);
  const stage = STAGES.find((s) => daysLeft <= s.daysBefore);
  if (!stage) return null;
  const scheduledFor = addDaysIso(endIso, -stage.daysBefore);
  // Kontrak pendek: jangan kirim "30 hari lagi" untuk kontrak 1 bulan yang baru dimulai
  if (scheduledFor < startIso) return null;
  return { type: stage.type, daysLeft, scheduledFor };
}

/** Kirim pengingat satu kontrak jika tahapnya belum pernah dikirim. true = terkirim. */
async function remindLease(tx: Prisma.TransactionClient, leaseId: string, today: string): Promise<boolean> {
  // Kunci kontrak: dua cron yang berjalan bersamaan tidak mengirim dobel
  await tx.$queryRaw`SELECT id FROM leases WHERE id = ${leaseId} FOR UPDATE`;
  const lease = await tx.lease.findFirst({
    where: { id: leaseId, status: "ACTIVE", autoRenew: false },
    select: {
      contractNumber: true,
      tenantId: true,
      startDate: true,
      endDate: true,
      room: { select: { code: true } },
      tenant: { select: { name: true, username: true } },
    },
  });
  if (!lease) return false;

  const stage = reminderStage(dbDateToIso(lease.startDate), dbDateToIso(lease.endDate), today);
  if (!stage) return false;

  // Satu baris per tahap. Jadwal berbeda = tanggal akhir kontrak sudah diubah (diperpanjang) → kirim lagi
  const key = { leaseId, type: stage.type, channel: "IN_APP" as const };
  const scheduledFor = isoToDbDate(stage.scheduledFor);
  const previous = await tx.contractReminder.findUnique({ where: { leaseId_type_channel: key } });
  if (previous?.sentAt && previous.scheduledFor.getTime() === scheduledFor.getTime()) return false;

  const sent = { scheduledFor, sentAt: new Date() };
  await tx.contractReminder.upsert({
    where: { leaseId_type_channel: key },
    create: { ...key, ...sent },
    update: sent,
  });

  const { contractNumber, room } = lease;
  const ended = stage.daysLeft < 0;
  const when = stage.daysLeft === 0 ? "hari ini" : `${stage.daysLeft} hari lagi`;
  const title = ended ? "Kontrak sudah berakhir" : `Kontrak berakhir ${when}`;
  const type = ended ? "CONTRACT_ENDED" : "CONTRACT_ENDING";
  const endText = `${ended ? "berakhir pada" : "berlaku sampai"} ${formatDate(lease.endDate)}`;
  const tenantName = lease.tenant.name ?? lease.tenant.username ?? "Penghuni";

  await notifyUser(
    lease.tenantId,
    {
      type,
      title,
      body: `Kontrak kamar ${room.code} ${endText}. Hubungi pengelola untuk memperpanjang atau mengatur kepindahan.`,
      link: "/portal",
    },
    tx,
  );
  await notifyAdmins(
    {
      type,
      title,
      body: `${contractNumber} – ${tenantName} (kamar ${room.code}) ${endText}.${ended ? " Perpanjang atau akhiri kontraknya." : ""}`,
      link: `/admin/kontrak/${leaseId}`,
    },
    tx,
  );
  return true;
}

/**
 * Cron harian: ingatkan penghuni & admin tentang kontrak durasi tetap yang akan / sudah berakhir.
 * Kontrak bulanan (autoRenew) dilewati karena tanggal akhirnya maju setiap sewa dibayar.
 * Tiap kontrak punya transaksi sendiri; yang gagal dicoba lagi saat cron berikutnya.
 */
export async function sendContractReminders(today = todayIso()) {
  const furthest = Math.max(...STAGES.map((s) => s.daysBefore));
  const leases = await prisma.lease.findMany({
    where: { status: "ACTIVE", autoRenew: false, endDate: { lte: isoToDbDate(addDaysIso(today, furthest)) } },
    orderBy: { endDate: "asc" },
    select: { id: true, contractNumber: true },
  });

  const sent: string[] = [];
  const failed: string[] = [];
  for (const { id, contractNumber } of leases) {
    try {
      if (await prisma.$transaction((tx) => remindLease(tx, id, today))) sent.push(contractNumber);
    } catch (e) {
      console.error(`[cron] pengingat ${contractNumber} gagal:`, e);
      failed.push(contractNumber);
    }
  }
  return { sent, failed };
}
