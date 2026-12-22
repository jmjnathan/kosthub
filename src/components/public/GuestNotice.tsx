import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";

const BUTTON = "p-button p-component no-underline";

type NoticeLink = { href: string; label: string };

/** Kartu pesan + tombol di halaman tamu (belum login, belum ada data, kamar tidak tersedia) */
export function GuestNotice({
  icon,
  title,
  description,
  links = [],
}: {
  icon: string;
  title: string;
  description?: string;
  /** Tombol pertama utama, sisanya outline */
  links?: NoticeLink[];
}) {
  return (
    <div className="app-card">
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          links.length > 0 ? (
            <div className="flex flex-wrap justify-content-center gap-2">
              {links.map((l, i) => (
                <Link key={l.href} href={l.href} className={i === 0 ? BUTTON : `${BUTTON} p-button-outlined`}>
                  {l.label}
                </Link>
              ))}
            </div>
          ) : undefined
        }
      />
    </div>
  );
}

/** Belum login; setelah masuk kembali ke `back` */
export function LoginNotice({ title, description, back }: { title: string; description: string; back: string }) {
  return (
    <GuestNotice
      icon="pi pi-user"
      title={title}
      description={description}
      links={[
        { href: `/login?callbackUrl=${encodeURIComponent(back)}`, label: "Masuk" },
        { href: "/register", label: "Daftar" },
      ]}
    />
  );
}

/** Admin membuka halaman tamu */
export function AdminNotice({ description, link }: { description: string; link: NoticeLink }) {
  return <GuestNotice icon="pi pi-info-circle" title="Halaman ini untuk calon penghuni" description={description} links={[link]} />;
}
