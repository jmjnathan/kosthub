import type { OccupantGender, RoomStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Harga efektif: override per kamar, atau harga dasar tipe kamar */
export function roomPrice(room: { priceOverride: number | null; roomType: { basePrice: number } }) {
  return room.priceOverride ?? room.roomType.basePrice;
}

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
      photos: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1, select: { url: true } },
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
  coverUrl: string | null;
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
      photos: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1 },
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
        coverUrl: r.photos[0]?.url ?? null,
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
