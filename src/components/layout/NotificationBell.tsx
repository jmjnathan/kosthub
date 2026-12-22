"use client";

import Link from "next/link";
import { useRef } from "react";
import { OverlayPanel } from "primereact/overlaypanel";
import { formatDate } from "@/lib/utils/format";
import type { ShellNotification } from "./types";

export function NotificationBell({ notifications }: { notifications: ShellNotification[] }) {
  const panelRef = useRef<OverlayPanel>(null);
  const hasUnread = notifications.some((n) => !n.read);

  return (
    <>
      <button
        type="button"
        className="icon-btn relative"
        aria-label={hasUnread ? "Notifikasi (ada yang belum dibaca)" : "Notifikasi"}
        onClick={(e) => panelRef.current?.toggle(e)}
      >
        <i className="pi pi-bell text-xl" aria-hidden />
        {hasUnread && <span className="notif-dot" />}
      </button>
      <OverlayPanel ref={panelRef} className="w-20rem">
        <p className="font-semibold text-900 mt-0 mb-2">Notifikasi</p>
        {notifications.length === 0 ? (
          <p className="text-600 m-0 text-sm">Belum ada notifikasi.</p>
        ) : (
          <ul className="list-none p-0 m-0 flex flex-column gap-2">
            {notifications.map((n) => {
              const content = (
                <>
                  <span className={`block text-sm ${n.read ? "text-700" : "text-900 font-semibold"}`}>{n.title}</span>
                  {n.body && <span className="block text-sm text-600">{n.body}</span>}
                  <span className="block text-xs text-500 mt-1">{formatDate(n.createdAt)}</span>
                </>
              );
              return (
                <li key={n.id} className="border-bottom-1 surface-border pb-2">
                  {n.link ? (
                    <Link href={n.link} className="no-underline">
                      {content}
                    </Link>
                  ) : (
                    content
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </OverlayPanel>
    </>
  );
}
