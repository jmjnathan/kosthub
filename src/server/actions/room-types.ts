"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, nextSortOrder, prisma } from "@/lib/prisma";
import { firstFieldErrors } from "@/lib/validations/helpers";
import { roomTypeSchema, type RoomTypeData, type RoomTypeFormValues } from "@/lib/validations/room-type";
import { logActivity } from "@/server/services/activity-log";
import type { ActionResult, FormResult } from "@/types/action";

type RoomTypeResult = FormResult<RoomTypeFormValues>;

function revalidateRoomTypes() {
  revalidatePath("/admin/master/tipe-kamar");
  revalidatePath("/admin/kamar"); // harga & nama tipe di tabel kamar
  revalidatePath("/"); // katalog: harga, filter tipe
}

const nameTaken = (name: string): RoomTypeResult => ({
  ok: false,
  fieldErrors: { name: `Tipe ${name} sudah ada.` },
});

/** "Kamar VIP Plus" → "kamar-vip-plus" */
function slugify(text: string) {
  const slug = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "tipe";
}

/** Slug unik (dipakai di URL filter katalog): "vip", lalu "vip-2", "vip-3", … jika sudah dipakai */
async function uniqueSlug(name: string, exceptId?: string) {
  const base = slugify(name);
  const taken = await prisma.roomType.findMany({
    where: { slug: { startsWith: base }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { slug: true },
  });
  const used = new Set(taken.map((t) => t.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Validasi + cek nama unik + saring fasilitas yang valid */
async function prepare(
  input: RoomTypeFormValues,
  exceptId?: string,
): Promise<{ data: RoomTypeData; facilityIds: string[] } | { fail: RoomTypeResult }> {
  const parsed = roomTypeSchema.safeParse(input);
  if (!parsed.success) return { fail: { ok: false, fieldErrors: firstFieldErrors(parsed.error) } };
  const data = parsed.data;

  const [sameName, facilities] = await Promise.all([
    prisma.roomType.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) },
      select: { id: true, name: true },
    }),
    prisma.facility.findMany({ where: { id: { in: data.facilityIds } }, select: { id: true } }),
  ]);
  if (sameName) return { fail: nameTaken(sameName.name) };
  return { data, facilityIds: facilities.map((f) => f.id) };
}

function columns(data: RoomTypeData) {
  return {
    name: data.name,
    description: data.description || null,
    basePrice: data.basePrice,
    sizeSqm: data.sizeSqm,
    capacity: data.capacity,
    isActive: data.isActive,
  };
}

export async function createRoomTypeAction(input: RoomTypeFormValues): Promise<RoomTypeResult> {
  const admin = await requireRole("ADMIN");
  const prepared = await prepare(input);
  if ("fail" in prepared) return prepared.fail;
  const { data, facilityIds } = prepared;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const sortOrder = data.sortOrder ?? nextSortOrder(await tx.roomType.aggregate({ _max: { sortOrder: true } }));
      const type = await tx.roomType.create({
        data: {
          ...columns(data),
          slug: await uniqueSlug(data.name),
          sortOrder,
          facilities: { connect: facilityIds.map((id) => ({ id })) },
        },
        select: { id: true },
      });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "RoomType",
          entityId: type.id,
          description: `Menambah tipe kamar ${data.name}`,
        },
        tx,
      );
      return type;
    });
    revalidateRoomTypes();
    return { ok: true, id: created.id };
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }
}

export async function updateRoomTypeAction(id: string, input: RoomTypeFormValues): Promise<RoomTypeResult> {
  const admin = await requireRole("ADMIN");
  const current = await prisma.roomType.findUnique({ where: { id }, select: { name: true, sortOrder: true } });
  if (!current) return { ok: false, error: "Tipe kamar tidak ditemukan atau sudah dihapus." };

  const prepared = await prepare(input, id);
  if ("fail" in prepared) return prepared.fail;
  const { data, facilityIds } = prepared;
  const renamed = data.name !== current.name;

  try {
    await prisma.$transaction([
      prisma.roomType.update({
        where: { id },
        data: {
          ...columns(data),
          // Slug ikut nama agar URL filter katalog tetap sesuai
          ...(renamed && { slug: await uniqueSlug(data.name, id) }),
          sortOrder: data.sortOrder ?? current.sortOrder,
          facilities: { set: facilityIds.map((fid) => ({ id: fid })) },
        },
      }),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "RoomType",
        entityId: id,
        description: `Mengubah tipe kamar ${data.name}${renamed ? ` (sebelumnya ${current.name})` : ""}`,
      }),
    ]);
  } catch (e) {
    if (isUniqueViolation(e)) return nameTaken(data.name);
    throw e;
  }

  revalidateRoomTypes();
  return { ok: true, id };
}

/** Hapus tipe kamar. Ditolak jika masih dipakai kamar mana pun: sarankan nonaktifkan. */
export async function deleteRoomTypeAction(id: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");
  const type = await prisma.roomType.findUnique({
    where: { id },
    select: {
      name: true,
      _count: { select: { rooms: true } },
      rooms: { where: { deletedAt: null }, select: { id: true } },
    },
  });
  if (!type) return { ok: false, error: "Tipe kamar tidak ditemukan." };

  if (type.rooms.length > 0) {
    return {
      ok: false,
      error: `Tipe ${type.name} masih dipakai ${type.rooms.length} kamar. Pindahkan kamarnya ke tipe lain, atau nonaktifkan tipe ini saja.`,
    };
  }
  if (type._count.rooms > 0) {
    return {
      ok: false,
      error: `Tipe ${type.name} tercatat di riwayat kamar yang sudah dihapus, jadi tidak bisa dihapus. Nonaktifkan saja.`,
    };
  }

  await prisma.$transaction([
    prisma.roomType.delete({ where: { id } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "RoomType",
      entityId: id,
      description: `Menghapus tipe kamar ${type.name}`,
    }),
  ]);

  revalidateRoomTypes();
  return { ok: true };
}
