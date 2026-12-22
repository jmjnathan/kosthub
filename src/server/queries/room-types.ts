import { toActiveStatus, type ActiveStatus } from "@/constants/status";
import { prisma } from "@/lib/prisma";
import type { RoomTypeFormValues } from "@/lib/validations/room-type";

export type RoomTypeRow = {
  id: string;
  name: string;
  basePrice: number;
  sizeSqm: number | null;
  capacity: number;
  /** Nama fasilitas standar, dipisah koma */
  facilities: string;
  /** Jumlah kamar (yang belum dihapus) bertipe ini */
  roomCount: number;
  sortOrder: number;
  status: ActiveStatus;
};

export async function getRoomTypeRows(): Promise<RoomTypeRow[]> {
  const types = await prisma.roomType.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      facilities: { orderBy: { sortOrder: "asc" }, select: { name: true } },
      _count: { select: { rooms: { where: { deletedAt: null } } } },
    },
  });

  return types.map((t) => ({
    id: t.id,
    name: t.name,
    basePrice: t.basePrice,
    sizeSqm: t.sizeSqm,
    capacity: t.capacity,
    facilities: t.facilities.map((f) => f.name).join(", "),
    roomCount: t._count.rooms,
    sortOrder: t.sortOrder,
    status: toActiveStatus(t.isActive),
  }));
}

export type RoomTypeEditData = { id: string; name: string; roomCount: number; values: RoomTypeFormValues };

export async function getRoomTypeForEdit(id: string): Promise<RoomTypeEditData | null> {
  const t = await prisma.roomType.findUnique({
    where: { id },
    include: {
      facilities: { select: { id: true } },
      _count: { select: { rooms: { where: { deletedAt: null } } } },
    },
  });
  if (!t) return null;

  return {
    id: t.id,
    name: t.name,
    roomCount: t._count.rooms,
    values: {
      name: t.name,
      description: t.description ?? "",
      basePrice: t.basePrice,
      sizeSqm: t.sizeSqm,
      capacity: t.capacity,
      facilityIds: t.facilities.map((f) => f.id),
      sortOrder: t.sortOrder,
      isActive: t.isActive,
    },
  };
}
