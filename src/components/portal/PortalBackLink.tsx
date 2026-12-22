import Link from "next/link";

/**
 * Tautan kembali di atas sub-halaman portal. Hanya tampil di HP: di laptop sudah ada breadcrumb,
 * sedangkan di HP portal tidak punya topbar/breadcrumb (lihat .app-shell--portal di globals.css).
 */
export function PortalBackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="portal-back no-underline lg:hidden">
      <i className="pi pi-arrow-left" aria-hidden />
      {label}
    </Link>
  );
}
