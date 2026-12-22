import { auth } from "@/auth";
import { AppShell } from "@/components/layout/AppShell";
import { getShellNotifications, toShellUser } from "@/server/queries/shell";

// Katalog membaca stok kamar terkini & sesi login
export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const user = session?.user?.id ? session.user : null;
  const notifications = user ? await getShellNotifications(user.id) : [];

  return (
    <AppShell area="guest" user={user && toShellUser(user)} notifications={notifications}>
      {children}
    </AppShell>
  );
}
