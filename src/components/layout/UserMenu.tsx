"use client";

import Link from "next/link";
import { useRef, useTransition } from "react";
import { Avatar } from "primereact/avatar";
import { Menu } from "primereact/menu";
import type { MenuItem } from "primereact/menuitem";
import { ROLE_HOME, ROLE_LABEL } from "@/constants/auth";
import { logoutAction } from "@/server/actions/auth";
import type { ShellUser } from "./types";

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** Blok profil di sidebar: avatar, nama, role, dan menu (dashboard / keluar). */
export function UserMenu({ user, collapsed = false }: { user: ShellUser | null; collapsed?: boolean }) {
  const menuRef = useRef<Menu>(null);
  const [pending, startTransition] = useTransition();

  if (!user) {
    return (
      <div className="sidebar-user flex flex-column gap-2">
        <Link href="/login" className="p-button p-component p-button-sm sidebar-btn-light justify-content-center no-underline">
          <i className="pi pi-sign-in mr-2" aria-hidden />
          <span className="nav-label">Masuk</span>
        </Link>
        {!collapsed && (
          <Link href="/register" className="text-center text-sm sidebar-muted no-underline">
            Belum punya akun? Daftar
          </Link>
        )}
      </div>
    );
  }

  const items: MenuItem[] = [
    { label: user.email, disabled: true, className: "text-sm" },
    { separator: true },
    ...(user.role !== "GUEST"
      ? [{ label: "Halaman Saya", icon: "pi pi-th-large", url: ROLE_HOME[user.role] }]
      : []),
    {
      label: pending ? "Keluar…" : "Keluar",
      icon: "pi pi-sign-out",
      command: () => startTransition(() => logoutAction()),
    },
  ];

  return (
    <>
      <button
        type="button"
        className="sidebar-user flex align-items-center gap-3 w-full"
        onClick={(e) => menuRef.current?.toggle(e)}
        aria-haspopup="menu"
      >
        <Avatar
          image={user.image ?? undefined}
          label={user.image ? undefined : initials(user.name)}
          shape="circle"
          size="large"
          className="flex-shrink-0 bg-white text-primary font-semibold"
        />
        <span className="user-meta flex-1 text-left overflow-hidden">
          <span className="block font-semibold white-space-nowrap overflow-hidden text-overflow-ellipsis">
            {user.name}
          </span>
          <span className="block text-sm sidebar-muted">{ROLE_LABEL[user.role]}</span>
        </span>
        <i className="pi pi-chevron-down user-meta" aria-hidden />
      </button>
      <Menu model={items} popup ref={menuRef} />
    </>
  );
}
