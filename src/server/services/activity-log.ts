import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type LogInput = {
  actorId: string;
  action: string; // CREATE, UPDATE, DELETE, VERIFY_PAYMENT, ...
  entityType: string; // "Room", "Invoice", ...
  entityId?: string;
  description?: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Catat jejak audit admin. Mengembalikan PrismaPromise sehingga bisa dimasukkan
 * ke prisma.$transaction([...]) bersama perubahan datanya.
 */
export function logActivity(input: LogInput) {
  return prisma.activityLog.create({ data: input });
}
