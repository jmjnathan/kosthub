import { toActiveStatus, type ActiveStatus, type FacilityKind } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import type { FacilityFormValues } from "@/lib/validations/facility";

export type FacilityRow = {
  id: string;
  name: string;
  icon: string | null;
  kind: FacilityKind;
  /** Jumlah tipe kamar yang menjadikannya fasilitas standar */
  typeCount: number;
  /** Jumlah kamar yang memilikinya sebagai fasilitas tambahan */
  roomCount: number;
  sortOrder: number;
  status: ActiveStatus;
};

const usageCount = {
  _count: { select: { roomTypes: true, rooms: { where: { deletedAt: null } } } },
} as const;

export async function getFacilityRows(): Promise<FacilityRow[]> {
  const facilities = await prisma.facility.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: usageCount,
  });

  return facilities.map((f) => ({
    id: f.id,
    name: f.name,
    icon: f.icon,
    kind: f.isShared ? "SHARED" : "IN_ROOM",
    typeCount: f._count.roomTypes,
    roomCount: f._count.rooms,
    sortOrder: f.sortOrder,
    status: toActiveStatus(f.isActive),
  }));
}

export type FacilityEditData = {
  id: string;
  name: string;
  typeCount: number;
  roomCount: number;
  values: FacilityFormValues;
};

export async function getFacilityForEdit(id: string): Promise<FacilityEditData | null> {
  const f = await prisma.facility.findUnique({ where: { id }, include: usageCount });
  if (!f) return null;
  return {
    id: f.id,
    name: f.name,
    typeCount: f._count.roomTypes,
    roomCount: f._count.rooms,
    values: { name: f.name, icon: f.icon, isShared: f.isShared, sortOrder: f.sortOrder, isActive: f.isActive },
  };
}

/**
 * Pilihan fasilitas dalam kamar untuk form kamar & tipe kamar (aktif, bukan fasilitas bersama).
 * `keepIds` = fasilitas yang sedang terpasang, tetap ditampilkan walau sudah nonaktif.
 */
export function getInRoomFacilityOptions(keepIds: string[] = []) {
  return prisma.facility.findMany({
    where: { OR: [{ isActive: true, isShared: false }, { id: { in: keepIds } }] },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true },
  });
}
