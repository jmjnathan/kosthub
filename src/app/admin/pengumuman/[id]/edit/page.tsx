import { notFound } from "next/navigation";
import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getAnnouncementForEdit } from "@/server/queries/announcements";

export const metadata = { title: "Ubah Pengumuman" };

export default async function EditAnnouncementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const announcement = await getAnnouncementForEdit(id);
  if (!announcement) notFound();
  return (
    <>
      <PageHeader title="Ubah Pengumuman" subtitle={announcement.values.title} />
      <AnnouncementForm id={announcement.id} initial={announcement.values} />
    </>
  );
}
