"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { isoToDbDate } from "@/lib/utils/date";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  tenantCreateSchema,
  tenantUpdateSchema,
  type TenantData,
  type TenantFormValues,
} from "@/lib/validations/tenant";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FieldErrors, FormResult } from "@/types/action";

type TenantResult = FormResult<TenantFormValues>;

function revalidateTenants() {
  revalidatePath("/admin", "layout"); // daftar & detail penghuni, kontrak, kamar, dashboard
}

/** Username, email, dan NIK tidak boleh sama dengan akun lain */
async function findConflicts(data: TenantData, exceptUserId?: string): Promise<FieldErrors<TenantFormValues> | null> {
  const notMe = exceptUserId ? { NOT: { id: exceptUserId } } : {};
  const [username, email, nik] = await Promise.all([
    prisma.user.findFirst({ where: { username: data.username, ...notMe }, select: { id: true } }),
    prisma.user.findFirst({ where: { email: data.email, ...notMe }, select: { id: true } }),
    data.nik
      ? prisma.tenantProfile.findFirst({
          where: { nik: data.nik, ...(exceptUserId && { NOT: { userId: exceptUserId } }) },
          select: { id: true },
        })
      : null,
  ]);

  const errors: FieldErrors<TenantFormValues> = {};
  if (username) errors.username = "Username sudah dipakai akun lain.";
  if (email) errors.email = "Email sudah dipakai akun lain.";
  if (nik) errors.nik = "NIK sudah terdaftar untuk penghuni lain.";
  return Object.keys(errors).length > 0 ? errors : null;
}

/** P2002 saat 2 admin menyimpan bersamaan: tunjukkan field yang bentrok */
function uniqueViolationResult(e: unknown): TenantResult {
  const target = String((e as Prisma.PrismaClientKnownRequestError).meta?.target ?? "");
  if (target.includes("nik")) return { ok: false, fieldErrors: { nik: "NIK sudah terdaftar untuk penghuni lain." } };
  if (target.includes("email")) return { ok: false, fieldErrors: { email: "Email sudah dipakai akun lain." } };
  return { ok: false, fieldErrors: { username: "Username sudah dipakai akun lain." } };
}

const userColumns = (data: TenantData) => ({
  name: data.name,
  phone: data.phone,
  email: data.email,
  username: data.username,
  isActive: data.isActive,
});

const profileColumns = (data: TenantData) => ({
  nik: data.nik || null,
  gender: data.gender,
  birthPlace: data.birthPlace || null,
  birthDate: data.birthDate ? isoToDbDate(data.birthDate) : null,
  occupation: data.occupation || null,
  institution: data.institution || null,
  originAddress: data.originAddress || null,
  vehiclePlate: data.vehiclePlate || null,
  emergencyContactName: data.emergencyContactName || null,
  emergencyContactPhone: data.emergencyContactPhone || null,
  emergencyContactRelation: data.emergencyContactRelation || null,
  notes: data.notes || null,
});

/** Tambah penghuni baru: akun login (role Penghuni) + data identitas. */
export async function createTenantAction(input: TenantFormValues): Promise<TenantResult> {
  const admin = await requireRole("ADMIN");
  const parsed = tenantCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const conflicts = await findConflicts(data);
  if (conflicts) return { ok: false, fieldErrors: conflicts };
  const passwordHash = await bcrypt.hash(data.password, 12);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          ...userColumns(data),
          role: "TENANT",
          passwordHash,
          tenantProfile: { create: profileColumns(data) },
        },
        select: { id: true },
      });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "Tenant",
          entityId: created.id,
          description: `Menambah penghuni ${data.name} (@${data.username})`,
        },
        tx,
      );
      return created;
    });

    revalidateTenants();
    return { ok: true, id: user.id };
  } catch (e) {
    if (isUniqueViolation(e)) return uniqueViolationResult(e);
    throw e;
  }
}

/** Ubah data penghuni. Kata sandi hanya diganti jika diisi. */
export async function updateTenantAction(userId: string, input: TenantFormValues): Promise<TenantResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.user.findFirst({
    where: { id: userId, role: "TENANT" },
    select: { name: true, isActive: true },
  });
  if (!current) return { ok: false, error: "Penghuni tidak ditemukan atau sudah dihapus." };

  const parsed = tenantUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;

  const conflicts = await findConflicts(data, userId);
  if (conflicts) return { ok: false, fieldErrors: conflicts };
  const passwordHash = data.password ? await bcrypt.hash(data.password, 12) : undefined;

  const notes = [
    data.name !== current.name && current.name ? `sebelumnya ${current.name}` : null,
    passwordHash ? "kata sandi direset" : null,
    data.isActive !== current.isActive ? (data.isActive ? "akun diaktifkan" : "akun dinonaktifkan") : null,
  ].filter(Boolean);

  try {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          ...userColumns(data),
          ...(passwordHash && { passwordHash }),
          tenantProfile: {
            upsert: { create: profileColumns(data), update: profileColumns(data) },
          },
        },
      }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "Tenant",
        entityId: userId,
        description: `Mengubah data penghuni ${data.name}${notes.length ? ` (${notes.join(", ")})` : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return uniqueViolationResult(e);
    throw e;
  }

  revalidateTenants();
  return { ok: true, id: userId };
}

/**
 * Hapus penghuni beserta akunnya. Hanya untuk data yang salah input:
 * penghuni yang sudah punya kontrak/tagihan/pembayaran/komplain ditolak, sarankan nonaktifkan.
 */
export async function deleteTenantAction(userId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const user = await prisma.user.findFirst({
    where: { id: userId, role: "TENANT" },
    select: {
      name: true,
      username: true,
      _count: { select: { leases: true, invoices: true, payments: true, complaints: true } },
    },
  });
  if (!user) return { ok: false, error: "Penghuni tidak ditemukan." };

  const name = user.name ?? user.username ?? "ini";
  const c = user._count;
  if (c.leases + c.invoices + c.payments + c.complaints > 0) {
    return {
      ok: false,
      error: `Penghuni ${name} sudah punya riwayat kontrak/tagihan, jadi tidak bisa dihapus. Nonaktifkan akunnya saja lewat menu Ubah.`,
    };
  }

  try {
    await prisma.$transaction([
      prisma.user.delete({ where: { id: userId } }),
      logActivity({
        actorId: admin.id,
        action: "DELETE",
        entityType: "Tenant",
        entityId: userId,
        description: `Menghapus penghuni ${name}`,
      }),
    ]);
  } catch (e) {
    // Data terkait baru ditambahkan admin lain di sela pengecekan
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") {
      return { ok: false, error: `Penghuni ${name} sudah punya data terkait. Nonaktifkan akunnya saja.` };
    }
    throw e;
  }

  revalidateTenants();
  return { ok: true };
}
