import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/lib/auth-guard";
import { getShellNotifications, toShellUser } from "@/server/queries/shell";

export const metadata: Metadata = { title: { default: "Dashboard Admin", template: "%s | Admin" } };

// Data per-user & real-time: jangan pernah di-prerender saat build
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADMIN");
  const notifications = await getShellNotifications(user.id);

  return (
    <AppShell area="admin" user={toShellUser(user)} notifications={notifications}>
      {children}
    </AppShell>
  );
}
