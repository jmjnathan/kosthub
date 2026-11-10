import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Middleware hanya memakai konfigurasi Edge-safe (tanpa Prisma)
export default NextAuth(authConfig).auth;

export const config = {
  // Lewati file statis, gambar, dan API (API dicek sendiri di route handler)
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
