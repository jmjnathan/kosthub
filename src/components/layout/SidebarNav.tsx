"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { classNames } from "primereact/utils";
import type { NavItem } from "@/constants/navigation";
import { isNavActive } from "@/lib/navigation";

type SidebarNavProps = {
  items: NavItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
};

export function SidebarNav({ items, collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const rootHref = items[0]?.href ?? "/";

  return (
    <nav className="flex flex-column gap-1" aria-label="Navigasi utama">
      {items.map((item) =>
        item.children ? (
          <NavGroup
            key={item.label}
            item={item}
            pathname={pathname}
            rootHref={rootHref}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ) : (
          <Link
            key={item.href}
            href={item.href!}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={classNames("nav-link", { "is-active": isNavActive(item, pathname, rootHref) })}
          >
            <i className={item.icon} aria-hidden />
            <span className="nav-label">{item.label}</span>
          </Link>
        ),
      )}
    </nav>
  );
}

function NavGroup({
  item,
  pathname,
  rootHref,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  rootHref: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const active = isNavActive(item, pathname, rootHref);
  const [open, setOpen] = useState(active);

  return (
    <div>
      <button
        type="button"
        className={classNames("nav-link", { "is-active": active && !open })}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={collapsed ? item.label : undefined}
      >
        <i className={item.icon} aria-hidden />
        <span className="nav-label">{item.label}</span>
        <i className={classNames("pi nav-chevron", open ? "pi-chevron-up" : "pi-chevron-down")} aria-hidden />
      </button>
      {open && (
        <div className="nav-children flex flex-column gap-1 mt-1">
          {item.children!.map((child) => (
            <Link
              key={child.href}
              href={child.href!}
              onClick={onNavigate}
              className={classNames("nav-link nav-link--child", {
                "is-active": isNavActive(child, pathname, rootHref),
              })}
            >
              <span className="nav-label">{child.label}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
