import type { DepositStatus, LeaseStatus, Prisma, RoomStatus } from "@prisma/client";
import { dbDateToIso, isoToDbDate, leaseEndIso } from "@/lib/utils/date";

/** Kontrak yang masih berjalan: Aktif, atau Menunggu (sudah dibuat, penghuni belum masuk) */
export const OPEN_LEASE_STATUSES = ["ACTIVE", "PENDING"] as const satisfies LeaseStatus[];

/** Deposit yang belum diselesaikan (masih bisa diubah nominal/statusnya) */
export const UNSETTLED_DEPOSIT = ["UNPAID", "HELD"] as const satisfies DepositStatus[];

const CONTRACT_PREFIX = "KTR-";

/**
 * Nomor kontrak berikutnya: KTR-0001, KTR-0002, …
 * Dipanggil di dalam transaksi; jika 2 admin menyimpan bersamaan, salah satunya kena unique
 * violation dan Server Action mencoba lagi.
 */
export async function nextContractNumber(tx: Prisma.TransactionClient): Promise<string> {
  const last = await tx.lease.findFirst({
    where: { contractNumber: { startsWith: CONTRACT_PREFIX } },
    // Urut teks aman selama nomor ≤ 4 digit (KTR-9999)
    orderBy: { contractNumber: "desc" },
    select: { contractNumber: true },
  });
  const n = last ? Number.parseInt(last.contractNumber.slice(CONTRACT_PREFIX.length), 10) || 0 : 0;
  return `${CONTRACT_PREFIX}${String(n + 1).padStart(4, "0")}`;
}

/**
 * Status kamar mengikuti kontrak & reservasinya. Panggil setiap kali kontrak dibuat,
 * diaktifkan, diakhiri, dihapus, atau dipindah kamar.
 *  - ada kontrak Aktif                          → Terisi
 *  - ada kontrak Menunggu / reservasi disetujui → Dipesan
 *  - selain itu: Perbaikan tetap Perbaikan, sisanya Tersedia
 */
export async function syncRoomStatus(tx: Prisma.TransactionClient, roomId: string): Promise<RoomStatus> {
  const room = await tx.room.findUniqueOrThrow({
    where: { id: roomId },
    select: {
      status: true,
      leases: { where: { status: { in: [...OPEN_LEASE_STATUSES] } }, select: { status: true } },
      reservations: { where: { status: "APPROVED" }, select: { id: true }, take: 1 },
    },
  });

  let next: RoomStatus;
  if (room.leases.some((l) => l.status === "ACTIVE")) next = "OCCUPIED";
  else if (room.leases.length > 0 || room.reservations.length > 0) next = "RESERVED";
  else next = room.status === "MAINTENANCE" ? "MAINTENANCE" : "AVAILABLE";

  if (next !== room.status) await tx.room.update({ where: { id: roomId }, data: { status: next } });
  return next;
}

/**
 * Perpanjangan kontrak BULANAN saat sewa dibayar.
 * Khusus penghuni yang memilih kontrak bulanan (autoRenew): tanggal akhir maju per bulan sampai
 * mencakup periode tagihan sewa yang baru lunas, jadi tanggal akhir = "berlaku s.d." yang sudah dibayar.
 * Bayar sewa Januari → berlaku sampai akhir periode Januari.
 * Kontrak durasi tetap (mis. 12 bulan) TIDAK bertambah saat dibayar → fungsi ini mengembalikan null.
 *
 * Panggil dari modul Tagihan/Pembayaran saat tagihan sewa (item RENT) berubah menjadi Lunas,
 * di dalam transaksi yang sama. Mengembalikan tanggal akhir baru, atau null jika tidak diperpanjang.
 * Catatan untuk cron pembuat tagihan: kontrak bulanan yang Aktif tetap dibuatkan tagihan bulan
 * berikutnya walau melewati tanggal akhir, karena tanggal akhir baru maju setelah dibayar.
 */
export async function extendLeaseForPaidPeriod(
  tx: Prisma.TransactionClient,
  leaseId: string,
  paidPeriodEnd: Date,
): Promise<Date | null> {
  const lease = await tx.lease.findUnique({
    where: { id: leaseId },
    select: { status: true, autoRenew: true, startDate: true, endDate: true },
  });
  // autoRenew hanya dipakai kontrak bulanan (lihat leaseTerm di validations/lease.ts)
  if (!lease || lease.status !== "ACTIVE" || !lease.autoRenew) return null;

  const start = dbDateToIso(lease.startDate);
  const target = dbDateToIso(paidPeriodEnd);
  if (dbDateToIso(lease.endDate) >= target) return null; // periode itu sudah tercakup

  // Maju per bulan sampai melewati periode yang dibayar (batas 50 tahun)
  let months = 1;
  while (leaseEndIso(start, months) < target && months < 600) months += 1;

  const endDate = isoToDbDate(leaseEndIso(start, months));
  await tx.lease.update({ where: { id: leaseId }, data: { endDate } });
  return endDate;
}

/** Hasil penyelesaian deposit saat kontrak berakhir: dikembalikan penuh / sebagian / hangus */
export function settleDepositStatus(amount: number, deduction: number): DepositStatus {
  if (deduction <= 0) return "REFUNDED";
  if (deduction >= amount) return "FORFEITED";
  return "PARTIALLY_REFUNDED";
}
