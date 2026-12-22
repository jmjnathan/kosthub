import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/auth-guard";
import { formatDate } from "@/lib/utils/format";
import { getLiveAnnouncements } from "@/server/queries/announcements";

export const metadata = { title: "Pengumuman" };

export default async function TenantAnnouncementsPage() {
  await requireRole("TENANT");
  const rows = await getLiveAnnouncements();
  return (
    <>
      <Link href="/portal" className="portal-back no-underline">
        <i className="pi pi-arrow-left" aria-hidden />
        Beranda
      </Link>
      <PageHeader title="Pengumuman" />
      {rows.length === 0 ? (
        <div className="app-card">
          <EmptyState icon="pi pi-megaphone" title="Belum ada pengumuman" />
        </div>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-column gap-3">
          {rows.map((a) => (
            <li key={a.id} className="app-card p-3">
              <h2 className="text-lg font-semibold text-900 m-0">
                {a.isPinned && <i className="pi pi-thumbtack text-primary mr-2" title="Disematkan" aria-label="Disematkan" />}
                {a.title}
              </h2>
              <span className="block text-sm text-500 mt-1">{formatDate(a.date, { dateStyle: "long" })}</span>
              <p className="mt-2 mb-0 line-height-3 white-space-pre-line ticket-text">{a.content}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
