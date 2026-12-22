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

/** Blok profil di dasar sidebar: avatar, nama, role, dan menu (dashboard / keluar). */
export function UserMenu({ user }: { user: ShellUser | null }) {
  const menuRef = useRef<Menu>(null);
  const [pending, startTransition] = useTransition();

  if (!user) {
    return (
      <div className="sidebar-user flex flex-column gap-2">
        <Link href="/login" className="p-button p-component p-button-sm sidebar-login justify-content-center no-underline">
          <i className="pi pi-sign-in" aria-hidden />
          <span className="nav-label ml-2">Masuk</span>
        </Link>
        <Link href="/register" className="user-meta text-center text-sm sidebar-muted no-underline">
          Belum punya akun? Daftar
        </Link>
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
          size="large"
          className="user-avatar flex-shrink-0 bg-primary font-semibold"
        />
        <span className="user-meta flex-1 text-left overflow-hidden">
          <span className="user-name block font-semibold white-space-nowrap overflow-hidden text-overflow-ellipsis">
            {user.name}
          </span>
          <span className="block text-sm sidebar-muted">{ROLE_LABEL[user.role]}</span>
        </span>
        <i className="pi pi-chevron-up user-meta" aria-hidden />
      </button>
      <Menu model={items} popup ref={menuRef} />
    </>
  );
}
