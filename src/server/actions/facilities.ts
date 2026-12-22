"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, nextSortOrder, prisma } from "@/lib/prisma";
import { facilityNameSchema, facilitySchema, type FacilityFormValues } from "@/lib/validations/facility";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FormResult } from "@/types/action";

type FacilityFormResult = FormResult<FacilityFormValues>;

function revalidateFacilities() {
  revalidatePath("/admin/master/fasilitas");
  revalidatePath("/admin/master/tipe-kamar");
  revalidatePath("/"); // daftar fasilitas di kartu katalog
}

const findByName = (name: string, exceptId?: string) =>
  prisma.facility.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { id: true, name: true, isShared: true, isActive: true },
  });

const nameTaken = (name: string): FacilityFormResult => ({
  ok: false,
  fieldErrors: { name: `Fasilitas ${name} sudah ada.` },
});

// ----------------------------------------------------------------------------
//  Menu Master Data → Fasilitas
// ----------------------------------------------------------------------------

export async function createFacilityAction(input: FacilityFormValues): Promise<FacilityFormResult> {
  const admin = await requireRole("ADMIN");
  const parsed = facilitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name);
  if (sameName) return nameTaken(sameName.name);

  try {
    const created = await prisma.$transaction(async (tx) => {
      const sortOrder = data.sortOrder ?? nextSortOrder(await tx.facility.aggregate({ _max: { sortOrder: true } }));
      const facility = await tx.facility.create({ data: { ...data, sortOrder }, select: { id: true } });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "Facility",
          entityId: facility.id,
          description: `Menambah fasilitas ${data.name}`,
        },
        tx,
      );
      return facility;
    });
    revalidateFacilities();
    return { ok: true, id: created.id };
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }
}

export async function updateFacilityAction(id: string, input: FacilityFormValues): Promise<FacilityFormResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.facility.findUnique({ where: { id }, select: { name: true, sortOrder: true } });
  if (!current) return { ok: false, error: "Fasilitas tidak ditemukan atau sudah dihapus." };

  const parsed = facilitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: firstFieldErrors(parsed.error) };
  const data = parsed.data;
  const sameName = await findByName(data.name, id);
  if (sameName) return nameTaken(sameName.name);
  const renamed = data.name !== current.name;

  try {
    await prisma.$transaction([
      prisma.facility.update({ where: { id }, data: { ...data, sortOrder: data.sortOrder ?? current.sortOrder } }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "Facility",
        entityId: id,
        description: `Mengubah fasilitas ${data.name}${renamed ? ` (sebelumnya ${current.name})` : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }

  revalidateFacilities();
  return { ok: true, id };
}

/** Hapus fasilitas. Ditolak jika masih terpasang di tipe kamar / kamar: sarankan nonaktifkan. */
export async function deleteFacilityAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const facility = await prisma.facility.findUnique({
    where: { id },
    select: { name: true, _count: { select: { roomTypes: true, rooms: { where: { deletedAt: null } } } } },
  });
  if (!facility) return { ok: false, error: "Fasilitas tidak ditemukan." };

  const { roomTypes, rooms } = facility._count;
  if (roomTypes > 0 || rooms > 0) {
    const usage = [roomTypes > 0 && `${roomTypes} tipe kamar`, rooms > 0 && `${rooms} kamar`].filter(Boolean).join(" dan ");
    return {
      ok: false,
      error: `Fasilitas ${facility.name} masih dipakai di ${usage}. Lepaskan dulu dari sana, atau nonaktifkan saja.`,
    };
  }

  await prisma.$transaction([
    prisma.facility.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "Facility",
      entityId: id,
      description: `Menghapus fasilitas ${facility.name}`,
    }),
  ]);

  revalidateFacilities();
  return { ok: true };
}

// ----------------------------------------------------------------------------
//  Tambah cepat dari form kamar / tipe kamar (FacilityPicker)
// ----------------------------------------------------------------------------

export type QuickAddFacilityResult =
  | { ok: true; facility: { id: string; name: string } }
  | { ok: false; error: string };

/**
 * Tambah fasilitas dalam kamar langsung dari kotak pilihan fasilitas.
 * Jika nama sudah ada (beda huruf besar/kecil pun), fasilitas lama yang dipakai, bukan dibuat ganda.
 */
export async function quickAddFacilityAction(name: string): Promise<QuickAddFacilityResult> {
  const admin = await requireRole("ADMIN");

  const parsed = facilityNameSchema.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const clean = parsed.data;

  const existing = await findByName(clean);
  if (existing?.isShared) {
    return { ok: false, error: `${existing.name} terdaftar sebagai fasilitas bersama, bukan fasilitas dalam kamar.` };
  }
  if (existing) {
    if (!existing.isActive) {
      await prisma.$transaction([
        prisma.facility.update({ where: { id: existing.id }, data: { isActive: true } }),
        logActivity({
          actorId: admin.id,
          action: "UPDATE",
          entityType: "Facility",
          entityId: existing.id,
          description: `Mengaktifkan kembali fasilitas ${existing.name}`,
        }),
      ]);
      revalidateFacilities();
    }
    return { ok: true, facility: { id: existing.id, name: existing.name } };
  }

  try {
    const facility = await prisma.$transaction(async (tx) => {
      const sortOrder = nextSortOrder(await tx.facility.aggregate({ _max: { sortOrder: true } }));
      const created = await tx.facility.create({ data: { name: clean, sortOrder }, select: { id: true, name: true } });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "Facility",
          entityId: created.id,
          description: `Menambah fasilitas ${created.name}`,
        },
        tx,
      );
      return created;
    });
    revalidateFacilities();
    return { ok: true, facility };
  } catch (e) {
    // Admin lain menambah nama yang sama di saat bersamaan: pakai yang sudah ada
    if (isUniqueViolation(e)) {
      const same = await findByName(clean);
      if (same && !same.isShared) return { ok: true, facility: { id: same.id, name: same.name } };
    }
    throw e;
  }
}
