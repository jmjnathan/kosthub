import type { NavItem } from "@/constants/navigation";

/** true jika item (atau salah satu anaknya) cocok dengan path aktif */
export function isNavActive(item: NavItem, pathname: string, rootHref: string): boolean {
  if (item.href) {
    if (item.href === rootHref) return pathname === rootHref; // root hanya aktif jika persis
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  }
  return item.children?.some((child) => isNavActive(child, pathname, rootHref)) ?? false;
}

/**
 * Jejak breadcrumb dari konfigurasi navigasi.
 * /admin/master/users → [Dashboard, Master Data, Users]
 */
export function getNavTrail(nav: NavItem[], pathname: string): NavItem[] {
  const root = nav[0];
  const trail: NavItem[] = [root];
  if (pathname === root.href) return trail;

  for (const item of nav.slice(1)) {
    if (!isNavActive(item, pathname, root.href ?? "/")) continue;
    trail.push(item);
    const child = item.children?.find((c) => isNavActive(c, pathname, root.href ?? "/"));
    if (child) trail.push(child);
    break;
  }
  return trail;
}
