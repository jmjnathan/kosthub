"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import type { NavItem } from "@/constants/navigation";
import { getNavTrail } from "@/lib/navigation";

/** "Dashboard > Manajemen Kamar" — dibangun dari konfigurasi navigasi. */
export function AppBreadcrumb({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  const trail = getNavTrail(nav, pathname);

  return (
    <nav className="app-breadcrumb" aria-label="Breadcrumb">
      <ol className="list-none flex align-items-center flex-wrap gap-2 m-0 p-0">
        {trail.map((item, i) => {
          const last = i === trail.length - 1;
          return (
            <Fragment key={item.label}>
              {i > 0 && <i className="pi pi-angle-right text-500" aria-hidden />}
              <li>
                {last || !item.href ? (
                  <span className={last ? "text-900" : "text-600"} aria-current={last ? "page" : undefined}>
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="text-600 no-underline hover:text-primary">
                    {item.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
