"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { Sidebar } from "primereact/sidebar";
import { classNames } from "primereact/utils";
import { NAV_BY_AREA, type NavArea } from "@/constants/navigation";
import { APP_NAME } from "@/constants/app";
import { AppBreadcrumb } from "./AppBreadcrumb";
import { BottomNav } from "./BottomNav";
import { NotificationBell } from "./NotificationBell";
import { SidebarNav } from "./SidebarNav";
import { UserMenu } from "./UserMenu";
import type { ShellNotification, ShellUser } from "./types";

type AppShellProps = {
  area: NavArea;
  user: ShellUser | null;
  notifications?: ShellNotification[];
  children: React.ReactNode;
};

const COLLAPSE_KEY = "sidebar-collapsed";

/**
 * Kerangka halaman untuk ketiga area.
 *  - Laptop (≥ 992px): sidebar Marian Blue + topbar putih + breadcrumb (semua area).
 *  - Mobile: admin → topbar + drawer; portal → bottom nav; guest → header brand + tombol Masuk.
 */
export function AppShell({ area, user, notifications = [], children }: AppShellProps) {
  const nav = NAV_BY_AREA[area];
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {}
  }, []);

  function toggleCollapsed() {
    setCollapsed((v) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, v ? "0" : "1");
      } catch {}
      return !v;
    });
  }

  const brand = (
    <Link href={nav[0].href!} className="brand flex align-items-center gap-2 no-underline">
      <i className="pi pi-building text-2xl" aria-hidden />
      <span className="brand-name text-xl font-bold">{APP_NAME}</span>
    </Link>
  );

  return (
    <div className={classNames("app-shell", `app-shell--${area}`, { "is-collapsed": collapsed })}>
      {/* ---------- Sidebar (laptop) ---------- */}
      <aside className="app-sidebar">
        <div className="sidebar-section flex align-items-center justify-content-between gap-2">
          {brand}
          <button
            type="button"
            className="icon-btn icon-btn--light"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Perlebar sidebar" : "Ciutkan sidebar"}
          >
            <i className={collapsed ? "pi pi-angle-double-right" : "pi pi-angle-double-left"} aria-hidden />
          </button>
        </div>
        <div className="sidebar-section">
          <UserMenu user={user} collapsed={collapsed} />
        </div>
        <div className="sidebar-section sidebar-section--nav flex-1">
          <SidebarNav items={nav} collapsed={collapsed} />
        </div>
      </aside>

      {/* ---------- Area utama ---------- */}
      <div className="app-main">
        <header className="app-topbar">
          {area === "admin" && (
            <button
              type="button"
              className="icon-btn lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
            >
              <i className="pi pi-bars text-xl" aria-hidden />
            </button>
          )}
          <div className="topbar-brand lg:hidden">{brand}</div>

          <div className="flex align-items-center gap-3 ml-auto">
            {area === "admin" && (
              <IconField iconPosition="left" className="hidden md:block">
                <InputIcon className="pi pi-search" />
                <InputText className="topbar-search" placeholder="Cari…" aria-label="Cari" />
              </IconField>
            )}
            {user && <NotificationBell notifications={notifications} />}
            {!user && (
              <Link href="/login" className="p-button p-component p-button-outlined p-button-sm p-button-rounded no-underline">
                Masuk
              </Link>
            )}
          </div>
        </header>

        <AppBreadcrumb nav={nav} />

        <main className="app-content">{children}</main>
      </div>

      {/* ---------- Mobile ---------- */}
      {area === "portal" && <BottomNav items={nav} />}
      {area === "admin" && (
        <Sidebar visible={drawerOpen} onHide={() => setDrawerOpen(false)} className="app-drawer" showCloseIcon={false}>
          <div className="sidebar-section">{brand}</div>
          <div className="sidebar-section">
            <UserMenu user={user} />
          </div>
          <div className="sidebar-section sidebar-section--nav">
            <SidebarNav items={nav} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </Sidebar>
      )}
    </div>
  );
}
