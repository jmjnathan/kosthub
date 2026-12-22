import { Prisma, PrismaClient } from "@prisma/client";

// Singleton: mencegah koneksi baru setiap hot-reload di development
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Error karena nilai unik bentrok (mis. nama sudah dipakai), biasanya akibat 2 admin menyimpan bersamaan */
export const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Urutan berikutnya untuk data baru (paling akhir) */
export const nextSortOrder = (current: { _max: { sortOrder: number | null } }) => (current._max.sortOrder ?? -1) + 1;
