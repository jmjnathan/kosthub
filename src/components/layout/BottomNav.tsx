"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { classNames } from "primereact/utils";
import type { NavItem } from "@/constants/navigation";
import { isNavActive } from "@/lib/navigation";

/** Navigasi bawah Portal Penghuni (hanya tampil < 992px). */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const rootHref = items[0]?.href ?? "/";

  return (
    <nav className="bottom-nav" aria-label="Navigasi bawah">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href!}
          className={classNames({ "is-active": isNavActive(item, pathname, rootHref) })}
        >
          <i className={`${item.icon} text-xl`} aria-hidden />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
