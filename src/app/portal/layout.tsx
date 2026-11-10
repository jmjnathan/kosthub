import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { requireRole } from "@/lib/auth-guard";
import { getShellNotifications, toShellUser } from "@/server/queries/shell";

export const metadata: Metadata = { title: { default: "Portal Penghuni", template: "%s | Portal Penghuni" } };

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("TENANT");
  const notifications = await getShellNotifications(user.id);

  return (
    <AppShell area="portal" user={toShellUser(user)} notifications={notifications}>
      {children}
    </AppShell>
  );
}
