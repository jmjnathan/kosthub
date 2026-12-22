"use client";

import Link from "next/link";
import { useState } from "react";
import { IconField } from "primereact/iconfield";
import { InputIcon } from "primereact/inputicon";
import { InputText } from "primereact/inputtext";
import { Sidebar } from "primereact/sidebar";
import { classNames } from "primereact/utils";
import { useTheme } from "@/components/providers/ThemeProvider";
import { NAV_BY_AREA, type NavArea } from "@/constants/navigation";
import { APP_NAME, KOS_NAME } from "@/constants/app";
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

/**
 * Kerangka halaman untuk ketiga area (desain Freya).
 *  - Laptop (≥ 992px): sidebar putih tetap + topbar + breadcrumb.
 *    Sidebar bisa dilepas sematannya (tombol bulat di header) → hanya ikon, melebar saat di-hover.
 *  - Mobile: admin → topbar + drawer; portal → bottom nav; guest → header brand + tombol Masuk.
 */
export function AppShell({ area, user, notifications = [], children }: AppShellProps) {
  const nav = NAV_BY_AREA[area];
  const { sidebarCollapsed: collapsed, setSidebarCollapsed } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleCollapsed = () => setSidebarCollapsed(!collapsed);

  const brand = (
    <Link href={nav[0].href!} className="brand no-underline">
      <i className="pi pi-building brand-logo" aria-hidden />
      <span className="brand-text">
        <span className="brand-name">{KOS_NAME}</span>
        <span className="brand-sub">by {APP_NAME}</span>
      </span>
    </Link>
  );

  return (
    <div className={classNames("app-shell", `app-shell--${area}`, { "is-collapsed": collapsed })}>
      {/* ---------- Sidebar (laptop) ---------- */}
      <aside className="app-sidebar">
        <div className="sidebar-header">
          {brand}
          <button
            type="button"
            className={classNames("sidebar-anchor", { "is-anchored": !collapsed })}
            onClick={toggleCollapsed}
            aria-pressed={!collapsed}
            aria-label={collapsed ? "Sematkan sidebar" : "Lepas sematan sidebar"}
            title={collapsed ? "Sematkan sidebar" : "Lepas sematan (sidebar jadi ikon saja)"}
          />
        </div>
        <div className="sidebar-section--nav">
          <SidebarNav items={nav} />
        </div>
        <div className="sidebar-section--user">
          <UserMenu user={user} />
        </div>
      </aside>

      {/* ---------- Area utama ---------- */}
      <div className="app-main">
        <header className="app-topbar">
          {area === "admin" && (
            <button
              type="button"
              className="topbar-menubutton lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
            >
              <i className="pi pi-bars" aria-hidden />
            </button>
          )}
          <div className="topbar-brand lg:hidden">{brand}</div>

          <div className="flex align-items-center gap-3 ml-auto">
            {area === "admin" && (
              <IconField iconPosition="left" className="topbar-search hidden md:block">
                <InputIcon className="pi pi-search" />
                <InputText placeholder="Cari…" aria-label="Cari" />
              </IconField>
            )}
            {/* HP: area tamu tidak punya sidebar / bottom nav */}
            {area === "guest" && user && user.role !== "ADMIN" && (
              <Link href="/reservasi" className="no-underline font-medium text-color lg:hidden">
                Reservasi Saya
              </Link>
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
          <div className="sidebar-header">{brand}</div>
          <div className="sidebar-section--nav">
            <SidebarNav items={nav} onNavigate={() => setDrawerOpen(false)} />
          </div>
          <div className="sidebar-section--user">
            <UserMenu user={user} />
          </div>
        </Sidebar>
      )}
    </div>
  );
}
