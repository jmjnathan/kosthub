import type { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ROLE_HOME } from "@/constants/auth";

/**
 * Lapis kedua RBAC untuk Server Component & Server Action.
 * Middleware sudah memblokir route, tapi Server Action bisa dipanggil langsung,
 * jadi setiap action yang mengubah data wajib memanggil ini.
 */
export async function requireRole(...roles: Role[]) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (roles.length > 0 && !roles.includes(session.user.role)) redirect(ROLE_HOME[session.user.role]);
  return session.user;
}
