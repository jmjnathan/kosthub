"use server";

import type { RoomStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth-guard";
import { isUniqueViolation, prisma } from "@/lib/prisma";
import { firstFieldErrors } from "@/lib/validations/helpers";
import {
  ROOM_MANUAL_STATUSES,
  ROOM_PHOTO_LIMITS,
  roomSchema,
  type RoomData,
  type RoomFormFields,
  type RoomFormValues,
} from "@/lib/validations/room";
import { logActivity } from "@/server/services/activity-log";
import { parsePhotoForm, removeFiles, storePhotos, type PhotoPlanItem } from "@/server/services/photos";
import type { ActionResult, FormResult } from "@/types/action";

type RoomResult = FormResult<RoomFormFields>;

const PHOTO_FOLDER = "rooms";
const photoError = (error: string): RoomResult => ({ ok: false, fieldErrors: { photos: error } });

/** Data baris RoomPhoto untuk foto baru: posisi di plan = sortOrder, posisi pertama = sampul */
function newPhotoRow(index: number, file: { url: string; key: string }) {
  return { url: file.url, storageKey: file.key, sortOrder: index, isCover: index === 0 };
}
const isNewPhoto = (p: PhotoPlanItem): p is { file: number } => "file" in p;

function revalidateRooms() {
  revalidatePath("/admin/kamar");
  revalidatePath("/"); // katalog publik
}

function codeTakenError(code: string, deleted: boolean): RoomResult {
  return {
    ok: false,
    fieldErrors: {
      code: deleted
        ? `No. kamar ${code} pernah dipakai kamar yang sudah dihapus. Gunakan nomor lain.`
        : `No. kamar ${code} sudah dipakai.`,
    },
  };
}


/**
 * Validasi + cek data rujukan (no. kamar unik, tipe kamar valid, fasilitas valid).
 * Mengembalikan data siap simpan, atau hasil gagal untuk dikirim balik ke form.
 */
async function prepareRoom(
  input: RoomFormValues,
  current?: { id: string; roomTypeId: string },
): Promise<{ data: RoomData; facilityIds: string[] } | { fail: RoomResult }> {
  const parsed = roomSchema.safeParse(input);
  if (!parsed.success) return { fail: { ok: false, fieldErrors: firstFieldErrors(parsed.error) } };
  const data = parsed.data;

  const [sameCode, roomType, facilities] = await Promise.all([
    prisma.room.findUnique({ where: { code: data.code }, select: { id: true, deletedAt: true } }),
    prisma.roomType.findUnique({ where: { id: data.roomTypeId }, select: { id: true, isActive: true } }),
    prisma.facility.findMany({ where: { id: { in: data.facilityIds } }, select: { id: true } }),
  ]);

  if (sameCode && sameCode.id !== current?.id) return { fail: codeTakenError(data.code, !!sameCode.deletedAt) };
  // Tipe nonaktif hanya boleh dipertahankan oleh kamar yang memang sudah memakainya
  if (!roomType || (!roomType.isActive && roomType.id !== current?.roomTypeId)) {
    return { fail: { ok: false, fieldErrors: { roomTypeId: "Tipe kamar tidak valid" } } };
  }

  return { data, facilityIds: facilities.map((f) => f.id) };
}

function roomColumns(data: RoomData) {
  return {
    code: data.code,
    name: data.name || null,
    floor: data.floor,
    roomTypeId: data.roomTypeId,
    priceOverride: data.priceOverride,
    sizeSqm: data.sizeSqm,
    occupantGender: data.occupantGender,
    description: data.description || null,
    isPublished: data.isPublished,
  };
}

/** Tambah kamar baru beserta fotonya. */
export async function createRoomAction(input: RoomFormValues, photoForm: FormData): Promise<RoomResult> {
  const admin = await requireRole("ADMIN");
  const prepared = await prepareRoom(input);
  if ("fail" in prepared) return prepared.fail;
  const { data, facilityIds } = prepared;

  const photos = parsePhotoForm(photoForm, ROOM_PHOTO_LIMITS);
  if ("error" in photos) return photoError(photos.error);
  if (!photos.plan.every(isNewPhoto)) return photoError("Data foto tidak valid.");
  const stored = await storePhotos(photos.files, PHOTO_FOLDER);
  if ("error" in stored) return photoError(stored.error);

  try {
    const room = await prisma.$transaction(async (tx) => {
      const created = await tx.room.create({
        data: {
          ...roomColumns(data),
          status: data.status,
          facilities: { connect: facilityIds.map((id) => ({ id })) },
          photos: {
            create: photos.plan.filter(isNewPhoto).map((p, i) => newPhotoRow(i, stored[p.file])),
          },
        },
        select: { id: true },
      });
      await logActivity(
        {
          actorId: admin.id,
          action: "CREATE",
          entityType: "Room",
          entityId: created.id,
          description: `Menambah kamar ${data.code}`,
        },
        tx,
      );
      return created;
    });

    revalidateRooms();
    return { ok: true, id: room.id };
  } catch (e) {
    await removeFiles(stored.map((s) => s.key)); // batalkan file yang sudah terunggah
    if (isUniqueViolation(e)) return codeTakenError(data.code, false);
    throw e;
  }
}

/** Ubah data & foto kamar. Status Terisi/Dipesan tidak bisa diubah dari sini (mengikuti kontrak & reservasi). */
export async function updateRoomAction(roomId: string, input: RoomFormValues, photoForm: FormData): Promise<RoomResult> {
  const admin = await requireRole("ADMIN");

  const current = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      id: true,
      code: true,
      status: true,
      roomTypeId: true,
      deletedAt: true,
      photos: { select: { id: true, storageKey: true } },
    },
  });
  if (!current || current.deletedAt) return { ok: false, error: "Kamar tidak ditemukan atau sudah dihapus." };

  const prepared = await prepareRoom(input, current);
  if ("fail" in prepared) return prepared.fail;
  const { data, facilityIds } = prepared;

  const photos = parsePhotoForm(photoForm, ROOM_PHOTO_LIMITS);
  if ("error" in photos) return photoError(photos.error);
  const ownIds = new Set(current.photos.map((p) => p.id));
  if (!photos.plan.every((p) => isNewPhoto(p) || ownIds.has(p.id))) return photoError("Data foto tidak valid.");
  const keptIds = new Set(photos.plan.flatMap((p) => (isNewPhoto(p) ? [] : [p.id])));
  const removed = current.photos.filter((p) => !keptIds.has(p.id));

  const stored = await storePhotos(photos.files, PHOTO_FOLDER);
  if ("error" in stored) return photoError(stored.error);

  const manual = (ROOM_MANUAL_STATUSES as readonly RoomStatus[]).includes(current.status);
  const renamed = data.code !== current.code ? ` (sebelumnya ${current.code})` : "";

  try {
    await prisma.$transaction([
      prisma.room.update({
        where: { id: roomId },
        data: {
          ...roomColumns(data),
          status: manual ? data.status : current.status,
          facilities: { set: facilityIds.map((id) => ({ id })) },
        },
      }),
      prisma.roomPhoto.deleteMany({ where: { id: { in: removed.map((p) => p.id) } } }),
      // Simpan urutan baru: posisi di plan = sortOrder, posisi pertama = sampul
      ...photos.plan.map((p, i) =>
        isNewPhoto(p)
          ? prisma.roomPhoto.create({ data: { roomId, ...newPhotoRow(i, stored[p.file]) } })
          : prisma.roomPhoto.update({ where: { id: p.id }, data: { sortOrder: i, isCover: i === 0 } }),
      ),
      logActivity({
        actorId: admin.id,
        action: "UPDATE",
        entityType: "Room",
        entityId: roomId,
        description: `Mengubah kamar ${data.code}${renamed}`,
      }),
    ]);
  } catch (e) {
    await removeFiles(stored.map((s) => s.key)); // batalkan file yang sudah terunggah
    if (isUniqueViolation(e)) return codeTakenError(data.code, false);
    throw e;
  }

  await removeFiles(removed.map((p) => p.storageKey)); // file foto yang dihapus dari kamar
  revalidateRooms();
  return { ok: true, id: roomId };
}

/** Soft delete kamar. Ditolak jika kamar masih punya kontrak aktif/menunggu. */
export async function deleteRoomAction(roomId: string): Promise<ActionResult> {
  const admin = await requireRole("ADMIN");

  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: {
      code: true,
      deletedAt: true,
      leases: { where: { status: { in: ["ACTIVE", "PENDING"] } }, select: { id: true }, take: 1 },
      reservations: { where: { status: { in: ["PENDING", "APPROVED"] } }, select: { code: true }, take: 1 },
    },
  });
  if (!room || room.deletedAt) return { ok: false, error: "Kamar tidak ditemukan." };
  if (room.leases.length > 0) return { ok: false, error: `Kamar ${room.code} masih memiliki kontrak aktif.` };
  if (room.reservations.length > 0) {
    return { ok: false, error: `Kamar ${room.code} masih punya reservasi ${room.reservations[0].code}. Tolak atau batalkan dulu.` };
  }

  await prisma.$transaction([
    prisma.room.update({ where: { id: roomId }, data: { deletedAt: new Date(), isPublished: false } }),
    logActivity({
      actorId: admin.id,
      action: "DELETE",
      entityType: "Room",
      entityId: roomId,
      description: `Menghapus kamar ${room.code}`,
    }),
  ]);

  revalidateRooms();
  return { ok: true };
}
