import type { DepositStatus, Gender, InvoiceStatus, LeaseStatus, OccupantGender } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { daysBetween, dbDateToIso, todayIso } from "@/lib/utils/date";
import {
  LEASE_TERM_LABEL,
  leaseTerm,
  type LateFeeTypeValue,
  type LeaseFormValues,
  type LeaseTerm,
} from "@/lib/validations/lease";
import { roomPrice } from "@/server/queries/rooms";
import { OPEN_LEASE_STATUSES, UNSETTLED_DEPOSIT } from "@/server/services/leases";

const OPEN_INVOICE = ["UNPAID", "PARTIALLY_PAID", "OVERDUE"] as const satisfies InvoiceStatus[];

/** Kontrak aktif yang berakhir dalam rentang ini ditandai "segera berakhir" */
export const ENDING_SOON_DAYS = 30;

export type LeaseEndAlert = "SOON" | "OVERDUE";

/** Data ringkas yang dipakai tombol Aktifkan / Akhiri Kontrak (tabel & halaman detail) */
export type LeaseActionTarget = {
  id: string;
  contractNumber: string;
  status: LeaseStatus;
  tenantName: string;
  roomCode: string;
  startDate: string;
  endDate: string;
  deposit: { amount: number; status: DepositStatus } | null;
  /** Jumlah tagihan yang belum lunas */
  openInvoices: number;
};

/**
 * Sisa hari kontrak aktif + penanda segera berakhir / lewat tanggal akhir.
 * Kontrak bulanan selalu berakhir dalam sebulan, jadi hanya ditandai jika sudah lewat (belum dibayar).
 */
function endInfo(status: LeaseStatus, term: LeaseTerm, endIso: string, today: string) {
  if (status !== "ACTIVE") return { daysLeft: null, endAlert: null };
  const daysLeft = daysBetween(today, endIso);
  const soon = term === "FIXED" && daysLeft <= ENDING_SOON_DAYS;
  const endAlert: LeaseEndAlert | null = daysLeft < 0 ? "OVERDUE" : soon ? "SOON" : null;
  return { daysLeft, endAlert };
}

// ----------------------------------------------------------------------------
//  Admin — tabel Kontrak
// ----------------------------------------------------------------------------

export type LeaseRow = LeaseActionTarget & {
  tenantId: string;
  roomId: string;
  typeName: string;
  term: LeaseTerm;
  /** "Bulanan" atau "12 bulan" */
  termLabel: string;
  monthlyRent: number;
  daysLeft: number | null;
  endAlert: LeaseEndAlert | null;
  /** Bisa dihapus: masih Menunggu, belum ada tagihan, deposit belum diterima */
  deletable: boolean;
};

export async function getLeaseRows(): Promise<LeaseRow[]> {
  const today = todayIso();
  const leases = await prisma.lease.findMany({
    orderBy: { contractNumber: "desc" },
    select: {
      id: true,
      contractNumber: true,
      status: true,
      startDate: true,
      endDate: true,
      monthlyRent: true,
      durationMonths: true,
      autoRenew: true,
      tenant: { select: { id: true, name: true, username: true } },
      room: { select: { id: true, code: true, roomType: { select: { name: true } } } },
      deposit: { select: { amount: true, status: true } },
      invoices: { where: { status: { in: [...OPEN_INVOICE] } }, select: { id: true } },
      _count: { select: { invoices: true } },
    },
  });

  return leases.map((l) => {
    const endDate = dbDateToIso(l.endDate);
    const term = leaseTerm(l);
    return {
      id: l.id,
      contractNumber: l.contractNumber,
      status: l.status,
      tenantId: l.tenant.id,
      tenantName: l.tenant.name ?? l.tenant.username ?? "-",
      roomId: l.room.id,
      roomCode: l.room.code,
      typeName: l.room.roomType.name,
      term,
      termLabel: term === "MONTHLY" ? LEASE_TERM_LABEL.MONTHLY : `${l.durationMonths} bulan`,
      startDate: dbDateToIso(l.startDate),
      endDate,
      monthlyRent: l.monthlyRent,
      deposit: l.deposit,
      openInvoices: l.invoices.length,
      ...endInfo(l.status, term, endDate, today),
      deletable: l.status === "PENDING" && l._count.invoices === 0 && l.deposit?.status !== "HELD",
    };
  });
}

// ----------------------------------------------------------------------------
//  Admin — form Buat / Ubah Kontrak
// ----------------------------------------------------------------------------

export type LeaseTenantOption = {
  id: string;
  name: string;
  username: string;
  /** Akun tamu (daftar sendiri lewat web): otomatis jadi Penghuni saat kontrak disimpan */
  isGuest: boolean;
  gender: Gender | null;
};

export type LeaseRoomOption = {
  id: string;
  code: string;
  typeName: string;
  floor: number;
  price: number;
  occupantGender: OccupantGender;
};

/**
 * Pilihan form kontrak: penghuni/tamu aktif yang belum punya kontrak berjalan,
 * dan kamar yang tidak sedang diperbaiki & belum dipakai kontrak berjalan.
 * `keep` = penghuni/kamar kontrak yang sedang diubah, tetap ditampilkan.
 */
export async function getLeaseFormOptions(keep: { tenantId?: string; roomId?: string } = {}) {
  const noOpenLease = { leases: { none: { status: { in: [...OPEN_LEASE_STATUSES] } } } };

  const [tenants, rooms] = await Promise.all([
    prisma.user.findMany({
      where: {
        OR: [
          { role: { in: ["TENANT", "GUEST"] }, isActive: true, ...noOpenLease },
          ...(keep.tenantId ? [{ id: keep.tenantId }] : []),
        ],
      },
      orderBy: [{ role: "asc" }, { name: "asc" }], // Penghuni dulu, lalu akun tamu
      select: { id: true, name: true, username: true, email: true, role: true, tenantProfile: { select: { gender: true } } },
    }),
    prisma.room.findMany({
      where: {
        OR: [
          { deletedAt: null, status: { not: "MAINTENANCE" }, ...noOpenLease },
          ...(keep.roomId ? [{ id: keep.roomId }] : []),
        ],
      },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        floor: true,
        priceOverride: true,
        occupantGender: true,
        roomType: { select: { name: true, basePrice: true } },
      },
    }),
  ]);

  return {
    tenants: tenants.map(
      (t): LeaseTenantOption => ({
        id: t.id,
        name: t.name ?? t.username ?? t.email,
        username: t.username ?? t.email,
        isGuest: t.role === "GUEST",
        gender: t.tenantProfile?.gender ?? null,
      }),
    ),
    rooms: rooms.map(
      (r): LeaseRoomOption => ({
        id: r.id,
        code: r.code,
        typeName: r.roomType.name,
        floor: r.floor,
        price: roomPrice(r),
        occupantGender: r.occupantGender,
      }),
    ),
  };
}

export type LeaseEditData = {
  id: string;
  contractNumber: string;
  status: LeaseStatus;
  /** Kontrak aktif: penghuni, kamar, dan tanggal mulai tidak bisa diganti */
  partiesLocked: boolean;
  /** Deposit sudah dikembalikan/hangus: tidak bisa diubah lagi */
  depositLocked: boolean;
  values: LeaseFormValues;
};

/** Hanya kontrak Menunggu/Aktif yang bisa diubah; selesai/diputus → null */
export async function getLeaseForEdit(id: string): Promise<LeaseEditData | null> {
  const l = await prisma.lease.findUnique({ where: { id }, include: { deposit: true } });
  if (!l || !(OPEN_LEASE_STATUSES as readonly string[]).includes(l.status)) return null;

  return {
    id: l.id,
    contractNumber: l.contractNumber,
    status: l.status,
    partiesLocked: l.status === "ACTIVE",
    depositLocked: !!l.deposit && !(UNSETTLED_DEPOSIT as readonly string[]).includes(l.deposit.status),
    values: {
      tenantId: l.tenantId,
      roomId: l.roomId,
      term: leaseTerm(l),
      startDate: dbDateToIso(l.startDate),
      durationMonths: l.durationMonths,
      monthlyRent: l.monthlyRent,
      billingDay: l.billingDay,
      gracePeriodDays: l.gracePeriodDays,
      lateFeeType: l.lateFeeType as LateFeeTypeValue,
      lateFeeAmount: l.lateFeeAmount || null,
      lateFeeMax: l.lateFeeMax,
      depositAmount: l.deposit?.amount ?? null,
      depositReceived: !!l.deposit && l.deposit.status !== "UNPAID",
      notes: l.notes ?? "",
    },
  };
}

// ----------------------------------------------------------------------------
//  Admin — halaman Detail Kontrak
// ----------------------------------------------------------------------------

export type LeaseDetail = LeaseActionTarget & {
  tenant: { id: string; name: string; phone: string | null; email: string };
  room: { id: string; code: string; typeName: string; floor: number };
  term: LeaseTerm;
  durationMonths: number;
  monthlyRent: number;
  billingDay: number;
  gracePeriodDays: number;
  lateFeeType: LateFeeTypeValue;
  lateFeeAmount: number;
  lateFeeMax: number | null;
  notes: string | null;
  terminatedAt: string | null;
  terminationReason: string | null;
  createdAt: string;
  daysLeft: number | null;
  endAlert: LeaseEndAlert | null;
  depositDetail: {
    amount: number;
    status: DepositStatus;
    receivedAt: string | null;
    deductionAmount: number;
    deductionNote: string | null;
    refundedAmount: number;
    settledAt: string | null;
  } | null;
  invoices: {
    id: string;
    invoiceNumber: string;
    periodStart: string | null;
    dueDate: string;
    total: number;
    outstanding: number;
    status: InvoiceStatus;
  }[];
};

export async function getLeaseDetail(id: string): Promise<LeaseDetail | null> {
  const l = await prisma.lease.findUnique({
    where: { id },
    include: {
      tenant: { select: { id: true, name: true, username: true, phone: true, email: true } },
      room: { select: { id: true, code: true, floor: true, roomType: { select: { name: true } } } },
      deposit: true,
      invoices: { orderBy: { dueDate: "desc" } },
    },
  });
  if (!l) return null;

  const endDate = dbDateToIso(l.endDate);
  const term = leaseTerm(l);
  const tenantName = l.tenant.name ?? l.tenant.username ?? l.tenant.email;
  const d = l.deposit;
  return {
    id: l.id,
    contractNumber: l.contractNumber,
    status: l.status,
    tenantName,
    roomCode: l.room.code,
    startDate: dbDateToIso(l.startDate),
    endDate,
    deposit: d && { amount: d.amount, status: d.status },
    openInvoices: l.invoices.filter((i) => (OPEN_INVOICE as readonly string[]).includes(i.status)).length,
    tenant: { id: l.tenant.id, name: tenantName, phone: l.tenant.phone, email: l.tenant.email },
    room: { id: l.room.id, code: l.room.code, typeName: l.room.roomType.name, floor: l.room.floor },
    term,
    durationMonths: l.durationMonths,
    monthlyRent: l.monthlyRent,
    billingDay: l.billingDay,
    gracePeriodDays: l.gracePeriodDays,
    lateFeeType: l.lateFeeType as LateFeeTypeValue,
    lateFeeAmount: l.lateFeeAmount,
    lateFeeMax: l.lateFeeMax,
    notes: l.notes,
    terminatedAt: l.terminatedAt ? dbDateToIso(l.terminatedAt) : null,
    terminationReason: l.terminationReason,
    createdAt: l.createdAt.toISOString(),
    ...endInfo(l.status, term, endDate, todayIso()),
    depositDetail: d && {
      amount: d.amount,
      status: d.status,
      receivedAt: d.receivedAt?.toISOString() ?? null,
      deductionAmount: d.deductionAmount,
      deductionNote: d.deductionNote,
      refundedAmount: d.refundedAmount,
      settledAt: d.settledAt?.toISOString() ?? null,
    },
    invoices: l.invoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      periodStart: i.periodStart ? dbDateToIso(i.periodStart) : null,
      dueDate: dbDateToIso(i.dueDate),
      total: i.total,
      outstanding: i.total - i.amountPaid,
      status: i.status,
    })),
  };
}
