import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** Notifikasi in-app (ikon lonceng di topbar). `type` mis. PAYMENT_SUBMITTED, PAYMENT_VERIFIED. */
type NotificationInput = {
  type: string;
  title: string;
  body?: string;
  link?: string;
};

type Db = Prisma.TransactionClient;

/** Kirim ke satu pengguna. Di dalam transaksi interaktif, kirim `tx` sebagai argumen ketiga. */
export function notifyUser(userId: string, input: NotificationInput, db: Db = prisma) {
  return db.notification.create({ data: { userId, ...input } });
}

/** Kirim ke semua admin aktif (mis. ada konfirmasi pembayaran baru yang perlu diverifikasi) */
export async function notifyAdmins(input: NotificationInput, db: Db = prisma) {
  const admins = await db.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
  if (admins.length === 0) return;
  await db.notification.createMany({ data: admins.map((a) => ({ userId: a.id, ...input })) });
}
