"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import type { NavItem } from "@/constants/navigation";
import { getNavTrail } from "@/lib/navigation";

/** Label sub-halaman menurut segmen terakhir URL: /admin/kamar/baru, /admin/kamar/<id>/edit */
const SUB_PAGE_LABELS: Record<string, string> = { baru: "Tambah", edit: "Ubah", bayar: "Bayar" };

/**
 * "Dashboard > Manajemen Kamar" — dibangun dari konfigurasi navigasi.
 * Sub-halaman menu ikut tampil: "Dashboard > Manajemen Kamar > Tambah".
 * Tidak ditampilkan di halaman utama area (mis. Dashboard), karena isinya hanya satu item.
 */
export function AppBreadcrumb({ nav }: { nav: NavItem[] }) {
  const pathname = usePathname();
  if (pathname === nav[0]?.href) return null;

  const trail: Pick<NavItem, "label" | "href">[] = getNavTrail(nav, pathname);
  const menuHref = trail[trail.length - 1]?.href;
  if (menuHref && pathname.startsWith(`${menuHref}/`)) {
    const segment = pathname.split("/").pop() ?? "";
    trail.push({ label: SUB_PAGE_LABELS[segment] ?? "Detail" });
  }

  return (
    <nav className="app-breadcrumb" aria-label="Breadcrumb">
      <ol className="list-none flex align-items-center flex-wrap gap-3 m-0 p-0">
        {trail.map((item, i) => {
          const last = i === trail.length - 1;
          return (
            <Fragment key={item.label}>
              {i > 0 && <i className="pi pi-angle-right text-xs" aria-hidden />}
              <li>
                {last || !item.href ? (
                  <span className={last ? "text-color" : undefined} aria-current={last ? "page" : undefined}>
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="no-underline hover:text-primary">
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
