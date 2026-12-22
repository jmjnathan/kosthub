import type { ShellNotification, ShellUser } from "@/components/layout/types";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";

export function toShellUser(user: Session["user"]): ShellUser {
  return {
    name: user.name ?? user.email ?? "Pengguna",
    email: user.email ?? "",
    role: user.role,
    image: user.image,
  };
}

export async function getShellNotifications(userId: string): Promise<ShellNotification[]> {
  const rows = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return rows.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    link: n.link,
    createdAt: n.createdAt.toISOString(),
    read: n.readAt !== null,
  }));
}
