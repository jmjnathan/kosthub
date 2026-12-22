import type { Role } from "@prisma/client";
import type { NextAuthConfig } from "next-auth";
import { AUTH_PAGES, PROTECTED_ROUTES, ROLE_HOME } from "@/constants/auth";

const isRole = (value: unknown): value is Role => typeof value === "string" && value in ROLE_HOME;

/**
 * Konfigurasi yang aman untuk Edge runtime (dipakai middleware).
 * Provider yang butuh Prisma/bcrypt ada di auth.ts.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    // RBAC tingkat route — dijalankan middleware di setiap request
    authorized({ auth, request: { nextUrl } }) {
      const role = auth?.user?.role;
      const path = nextUrl.pathname;

      // Sudah login tapi membuka /login atau /register → arahkan ke halaman role-nya
      if (AUTH_PAGES.includes(path)) {
        return role ? Response.redirect(new URL(ROLE_HOME[role], nextUrl)) : true;
      }

      const rule = PROTECTED_ROUTES.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`));
      if (!rule) return true; // halaman publik
      if (!role) return false; // belum login → redirect ke /login?callbackUrl=...
      if (!rule.roles.includes(role)) return Response.redirect(new URL(ROLE_HOME[role], nextUrl));
      return true;
    },

    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },

    session({ session, token }) {
      if (typeof token.id === "string") session.user.id = token.id;
      if (isRole(token.role)) session.user.role = token.role;
      return session;
    },
  },
} satisfies NextAuthConfig;
