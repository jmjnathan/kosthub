import type { DepositStatus, InvoiceStatus, LeaseStatus } from "@prisma/client";
import { toActiveStatus, type ActiveStatus, type TenantLeaseState } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import { dbDateToIso } from "@/lib/utils/date";
import type { TenantFormValues } from "@/lib/validations/tenant";
import { OPEN_LEASE_STATUSES } from "@/server/services/leases";

// ----------------------------------------------------------------------------
//  Admin — tabel Penghuni
// ----------------------------------------------------------------------------

export type TenantRow = {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  /** Kamar dari kontrak aktif/menunggu */
  roomCode: string | null;
  leaseState: TenantLeaseState;
  /** Tanggal akhir kontrak aktif/menunggu ("YYYY-MM-DD") */
  leaseEnd: string | null;
  /** Status akun: nonaktif = tidak bisa login */
  status: ActiveStatus;
  /** Punya riwayat kontrak/tagihan/pembayaran/komplain → tidak bisa dihapus */
  hasHistory: boolean;
  joinedAt: string;
};

export async function getTenantRows(): Promise<TenantRow[]> {
  const users = await prisma.user.findMany({
    where: { role: "TENANT" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      leases: {
        where: { status: { in: [...OPEN_LEASE_STATUSES] } },
        orderBy: { startDate: "asc" },
        select: { status: true, endDate: true, room: { select: { code: true } } },
      },
      _count: { select: { leases: true, invoices: true, payments: true, complaints: true } },
    },
  });

  return users.map((u) => {
    const lease = u.leases.find((l) => l.status === "ACTIVE") ?? u.leases[0];
    const c = u._count;
    return {
      id: u.id,
      name: u.name ?? u.username ?? u.email,
      username: u.username ?? "",
      email: u.email,
      phone: u.phone ?? "",
      roomCode: lease?.room.code ?? null,
      leaseState: (lease?.status as TenantLeaseState | undefined) ?? "NONE",
      leaseEnd: lease ? dbDateToIso(lease.endDate) : null,
      status: toActiveStatus(u.isActive),
      hasHistory: c.leases + c.invoices + c.payments + c.complaints > 0,
      joinedAt: u.createdAt.toISOString(),
    };
  });
}

// ----------------------------------------------------------------------------
//  Admin — form Ubah Penghuni
// ----------------------------------------------------------------------------

export async function getTenantForEdit(id: string): Promise<{ id: string; name: string; values: TenantFormValues } | null> {
  const u = await prisma.user.findFirst({ where: { id, role: "TENANT" }, include: { tenantProfile: true } });
  if (!u) return null;
  const p = u.tenantProfile;

  return {
    id: u.id,
    name: u.name ?? u.username ?? u.email,
    values: {
      name: u.name ?? "",
      phone: u.phone ?? "",
      email: u.email,
      username: u.username ?? "",
      password: "",
      isActive: u.isActive,
      nik: p?.nik ?? "",
      gender: p?.gender ?? null,
      birthPlace: p?.birthPlace ?? "",
      birthDate: p?.birthDate ? dbDateToIso(p.birthDate) : "",
      occupation: p?.occupation ?? "",
      institution: p?.institution ?? "",
      originAddress: p?.originAddress ?? "",
      vehiclePlate: p?.vehiclePlate ?? "",
      emergencyContactName: p?.emergencyContactName ?? "",
      emergencyContactPhone: p?.emergencyContactPhone ?? "",
      emergencyContactRelation: p?.emergencyContactRelation ?? "",
      notes: p?.notes ?? "",
    },
  };
}

// ----------------------------------------------------------------------------
//  Admin — halaman Detail Penghuni
// ----------------------------------------------------------------------------

export type TenantDetail = {
  id: string;
  values: TenantFormValues;
  isActive: boolean;
  joinedAt: string;
  lastLoginAt: string | null;
  /** Ada kontrak aktif/menunggu → tombol Buat Kontrak disembunyikan */
  hasOpenLease: boolean;
  leases: {
    id: string;
    contractNumber: string;
    roomCode: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    status: LeaseStatus;
    depositStatus: DepositStatus | null;
  }[];
  unpaid: { count: number; amount: number };
  recentInvoices: {
    id: string;
    invoiceNumber: string;
    dueDate: string;
    total: number;
    outstanding: number;
    status: InvoiceStatus;
  }[];
};

export async function getTenantDetail(id: string): Promise<TenantDetail | null> {
  const [edit, user] = await Promise.all([
    getTenantForEdit(id),
    prisma.user.findFirst({
      where: { id, role: "TENANT" },
      select: {
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        leases: {
          orderBy: { startDate: "desc" },
          select: {
            id: true,
            contractNumber: true,
            startDate: true,
            endDate: true,
            monthlyRent: true,
            status: true,
            room: { select: { code: true } },
            deposit: { select: { status: true } },
          },
        },
        invoices: {
          where: { status: { not: "VOID" } },
          orderBy: { dueDate: "desc" },
          select: { id: true, invoiceNumber: true, dueDate: true, total: true, amountPaid: true, status: true },
        },
      },
    }),
  ]);
  if (!edit || !user) return null;

  const open = user.invoices.filter((i) => ["UNPAID", "PARTIALLY_PAID", "OVERDUE"].includes(i.status));
  return {
    id,
    values: edit.values,
    isActive: user.isActive,
    joinedAt: user.createdAt.toISOString(),
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    hasOpenLease: user.leases.some((l) => (OPEN_LEASE_STATUSES as readonly string[]).includes(l.status)),
    leases: user.leases.map((l) => ({
      id: l.id,
      contractNumber: l.contractNumber,
      roomCode: l.room.code,
      startDate: dbDateToIso(l.startDate),
      endDate: dbDateToIso(l.endDate),
      monthlyRent: l.monthlyRent,
      status: l.status,
      depositStatus: l.deposit?.status ?? null,
    })),
    unpaid: { count: open.length, amount: open.reduce((sum, i) => sum + i.total - i.amountPaid, 0) },
    recentInvoices: user.invoices.slice(0, 5).map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      dueDate: dbDateToIso(i.dueDate),
      total: i.total,
      outstanding: i.total - i.amountPaid,
      status: i.status,
    })),
  };
}
