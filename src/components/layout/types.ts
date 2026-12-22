import type { Role } from "@prisma/client";

export type ShellUser = {
  name: string;
  email: string;
  role: Role;
  image?: string | null;
};

export type ShellNotification = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  createdAt: string; // ISO, aman dikirim ke Client Component
  read: boolean;
};
