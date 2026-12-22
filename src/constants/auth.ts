import type { Role } from "@prisma/client";

// File ini dipakai di middleware (Edge runtime): hanya boleh import tipe dari Prisma.

/** Halaman awal setelah login, per role */
export const ROLE_HOME: Record<Role, string> = {
  ADMIN: "/admin",
  TENANT: "/portal",
  GUEST: "/",
};

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrator",
  TENANT: "Penghuni",
  GUEST: "Tamu",
};

/** Prefix URL yang dilindungi dan role yang boleh mengaksesnya */
export const PROTECTED_ROUTES: { prefix: string; roles: Role[] }[] = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/portal", roles: ["TENANT"] },
];

export const AUTH_PAGES = ["/login", "/register"];
