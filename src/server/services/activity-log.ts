import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type LogInput = {
  actorId?: string; // kosong = dijalankan sistem (cron)
  action: string; // CREATE, UPDATE, DELETE, VERIFY_PAYMENT, ...
  entityType: string; // "Room", "Invoice", ...
  entityId?: string;
  description?: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Catat jejak audit admin. Mengembalikan PrismaPromise sehingga bisa dimasukkan
 * ke prisma.$transaction([...]) bersama perubahan datanya.
 * Di dalam transaksi interaktif, kirim `tx` sebagai argumen kedua.
 */
export function logActivity(input: LogInput, db: Prisma.TransactionClient = prisma) {
  return db.activityLog.create({ data: input });
}
