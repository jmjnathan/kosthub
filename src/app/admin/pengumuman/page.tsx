import { AnnouncementTable } from "@/components/admin/AnnouncementTable";
import { getAnnouncementRows } from "@/server/queries/announcements";

export const metadata = { title: "Pengumuman" };

export default async function AnnouncementsPage() {
  return <AnnouncementTable rows={await getAnnouncementRows()} />;
}
