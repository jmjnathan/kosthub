import type { OccupantGender, Prisma, RoomStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ROOM_MANUAL_STATUSES, type RoomFormValues } from "@/lib/validations/room";
import { getInRoomFacilityOptions } from "@/server/queries/facilities";

/** Harga efektif: override per kamar, atau harga dasar tipe kamar */
export function roomPrice(room: { priceOverride: number | null; roomType: { basePrice: number } }) {
  return room.priceOverride ?? room.roomType.basePrice;
}

/** Urutan tampil foto kamar: sampul dulu, lalu sesuai urutan yang diatur admin */
const PHOTO_ORDER = [
  { isCover: "desc" },
  { sortOrder: "asc" },
] satisfies Prisma.RoomPhotoOrderByWithRelationInput[];

// ----------------------------------------------------------------------------
//  Admin — tabel Manajemen Kamar
// ----------------------------------------------------------------------------

export type AdminRoomRow = {
  id: string;
  code: string;
  typeName: string;
  price: number;
  status: RoomStatus;
  coverUrl: string | null;
  tenantName: string | null;
};

export async function getAdminRooms(): Promise<AdminRoomRow[]> {
  const rooms = await prisma.room.findMany({
    where: { deletedAt: null },
    orderBy: { code: "asc" },
    include: {
      roomType: { select: { name: true, basePrice: true } },
      photos: { orderBy: PHOTO_ORDER, take: 1, select: { url: true } },
      leases: {
        where: { status: "ACTIVE" },
        take: 1,
        select: { tenant: { select: { name: true } } },
      },
    },
  });

  return rooms.map((r) => ({
    id: r.id,
    code: r.code,
    typeName: r.roomType.name,
    price: roomPrice(r),
    status: r.status,
    coverUrl: r.photos[0]?.url ?? null,
    tenantName: r.leases[0]?.tenant.name ?? null,
  }));
}

// ----------------------------------------------------------------------------
//  Admin — form Tambah / Ubah Kamar
// ----------------------------------------------------------------------------

export type RoomTypeOption = {
  id: string;
  name: string;
  basePrice: number;
  sizeSqm: number | null;
  /** Nama fasilitas standar tipe ini */
  facilities: string[];
};
export type FacilityOption = { id: string; name: string };

/**
 * Pilihan untuk form kamar: tipe kamar aktif + fasilitas dalam kamar (bukan fasilitas bersama).
 * `keep` = nilai yang sedang dipakai kamar, tetap ditampilkan walau sudah nonaktif.
 */
export async function getRoomFormOptions(keep: { roomTypeId?: string; facilityIds?: string[] } = {}) {
  const [roomTypes, facilities] = await Promise.all([
    prisma.roomType.findMany({
      where: { OR: [{ isActive: true }, ...(keep.roomTypeId ? [{ id: keep.roomTypeId }] : [])] },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        basePrice: true,
        sizeSqm: true,
        facilities: { orderBy: { sortOrder: "asc" }, select: { name: true } },
      },
    }),
    getInRoomFacilityOptions(keep.facilityIds),
  ]);

  return {
    roomTypes: roomTypes.map((t): RoomTypeOption => ({ ...t, facilities: t.facilities.map((f) => f.name) })),
    facilities: facilities satisfies FacilityOption[],
  };
}

export type RoomEditData = {
  id: string;
  code: string;
  /** Diisi jika status Terisi/Dipesan: diatur otomatis, tidak bisa diubah di form */
  lockedStatus: RoomStatus | null;
  values: RoomFormValues;
  /** Foto tersimpan, urut tampil (pertama = sampul) */
  photos: { id: string; url: string }[];
};

export async function getRoomForEdit(id: string): Promise<RoomEditData | null> {
  const room = await prisma.room.findFirst({
    where: { id, deletedAt: null },
    include: {
      facilities: { select: { id: true } },
      photos: { orderBy: PHOTO_ORDER, select: { id: true, url: true } },
    },
  });
  if (!room) return null;

  const manual = (ROOM_MANUAL_STATUSES as readonly RoomStatus[]).includes(room.status);
  return {
    id: room.id,
    code: room.code,
    lockedStatus: manual ? null : room.status,
    values: {
      code: room.code,
      name: room.name ?? "",
      floor: room.floor,
      roomTypeId: room.roomTypeId,
      priceOverride: room.priceOverride,
      sizeSqm: room.sizeSqm,
      occupantGender: room.occupantGender,
      status: manual ? (room.status as RoomFormValues["status"]) : "AVAILABLE",
      description: room.description ?? "",
      isPublished: room.isPublished,
      facilityIds: room.facilities.map((f) => f.id),
    },
    photos: room.photos,
  };
}

// ----------------------------------------------------------------------------
//  Guest — katalog kamar kosong
// ----------------------------------------------------------------------------

export type CatalogFilters = {
  q?: string;
  type?: string; // slug RoomType
  price?: string; // key dari PRICE_RANGES
  gender?: OccupantGender;
};

export const PRICE_RANGES: Record<string, { label: string; min: number; max: number }> = {
  "lt-1jt": { label: "< Rp 1 jt", min: 0, max: 999_999 },
  "1-1.5jt": { label: "Rp 1 – 1,5 jt", min: 1_000_000, max: 1_500_000 },
  "1.5-2jt": { label: "Rp 1,5 – 2 jt", min: 1_500_001, max: 2_000_000 },
  "gt-2jt": { label: "> Rp 2 jt", min: 2_000_001, max: Number.MAX_SAFE_INTEGER },
};

export type CatalogRoom = {
  id: string;
  code: string;
  title: string;
  price: number;
  /** URL foto, urut tampil (pertama = sampul); bisa digeser di kartu katalog */
  photos: string[];
  facilities: { name: string; icon: string | null }[];
  occupantGender: OccupantGender;
};

export async function getCatalogRooms(filters: CatalogFilters): Promise<CatalogRoom[]> {
  const q = filters.q?.trim();
  const rooms = await prisma.room.findMany({
    where: {
      deletedAt: null,
      isPublished: true,
      status: "AVAILABLE",
      ...(filters.type && { roomType: { slug: filters.type } }),
      ...(filters.gender && { occupantGender: { in: [filters.gender, "MIXED"] } }),
      ...(q && {
        OR: [
          { code: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
          { roomType: { name: { contains: q, mode: "insensitive" } } },
        ],
      }),
    },
    orderBy: { code: "asc" },
    include: {
      roomType: { include: { facilities: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } } },
      facilities: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      photos: { orderBy: PHOTO_ORDER, select: { url: true } },
    },
  });

  // Filter harga di aplikasi karena harga efektif = override ?? harga tipe
  const range = filters.price ? PRICE_RANGES[filters.price] : undefined;

  return rooms
    .map((r) => {
      const facilities = new Map<string, { name: string; icon: string | null }>();
      for (const f of [...r.roomType.facilities, ...r.facilities]) {
        if (!f.isShared) facilities.set(f.id, { name: f.name, icon: f.icon });
      }
      return {
        id: r.id,
        code: r.code,
        title: `${r.name ?? `Kamar ${r.roomType.name}`} (${r.code})`,
        price: roomPrice(r),
        photos: r.photos.map((p) => p.url),
        facilities: [...facilities.values()],
        occupantGender: r.occupantGender,
      };
    })
    .filter((r) => !range || (r.price >= range.min && r.price <= range.max));
}

export async function getRoomTypeOptions() {
  return prisma.roomType.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true },
  });
}

// ----------------------------------------------------------------------------
//  Guest — detail kamar
// ----------------------------------------------------------------------------

/** Kamar yang ditampilkan ke publik; disembunyikan / dihapus → null (404). Kamar terisi tetap bisa dilihat. */
export async function getPublicRoom(id: string) {
  const r = await prisma.room.findFirst({
    where: { id, deletedAt: null, isPublished: true },
    include: {
      roomType: { include: { facilities: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } } },
      facilities: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      photos: { orderBy: PHOTO_ORDER, select: { url: true } },
    },
  });
  if (!r) return null;
  const facilities = [...new Map([...r.roomType.facilities, ...r.facilities].map((f) => [f.id, f])).values()];
  const pick = (shared: boolean) => facilities.filter((f) => f.isShared === shared).map((f) => ({ name: f.name, icon: f.icon }));
  return {
    id: r.id,
    code: r.code,
    title: `${r.name ?? `Kamar ${r.roomType.name}`} (${r.code})`,
    typeName: r.roomType.name,
    price: roomPrice(r),
    floor: r.floor,
    sizeSqm: r.sizeSqm ?? r.roomType.sizeSqm,
    description: r.description ?? r.roomType.description,
    occupantGender: r.occupantGender,
    available: r.status === "AVAILABLE",
    photos: r.photos.map((p) => p.url),
    facilities: pick(false),
    sharedFacilities: pick(true),
  };
}
