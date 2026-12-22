"use client";

import { useTransition } from "react";
import { Button } from "primereact/button";
import { NotificationBell } from "@/components/layout/NotificationBell";
import type { ShellNotification } from "@/components/layout/types";
import { logoutAction } from "@/server/actions/auth";

/** Header "Halo, Ahmad! 👋" + Logout + lonceng — hanya tampil di mobile (desain portal). */
export function PortalGreeting({ name, notifications }: { name: string; notifications: ShellNotification[] }) {
  const [pending, startTransition] = useTransition();
  const firstName = name.split(" ")[0];

  return (
    <div className="flex align-items-center gap-2">
      <h1 className="text-2xl font-bold text-900 m-0 flex-1">Halo, {firstName}! 👋</h1>
      <Button
        label="Logout"
        size="small"
        outlined
        severity="secondary"
        className="lg:hidden"
        loading={pending}
        onClick={() => startTransition(() => logoutAction())}
      />
      <span className="lg:hidden">
        <NotificationBell notifications={notifications} />
      </span>
    </div>
  );
}
