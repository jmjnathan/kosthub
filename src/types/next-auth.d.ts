import type { Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
  }
}

// Catatan: tipe JWT (token.id / token.role) tidak di-augment karena @auth/core
// hanya terpasang di dalam next-auth; nilainya divalidasi di callback session (auth.config.ts).
