import { AnnouncementForm } from "@/components/admin/AnnouncementForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { todayIso } from "@/lib/utils/date";

export const metadata = { title: "Buat Pengumuman" };

export default function NewAnnouncementPage() {
  return (
    <>
      <PageHeader title="Buat Pengumuman" subtitle="Kolom bertanda * wajib diisi." />
      <AnnouncementForm
        initial={{ title: "", content: "", startDate: todayIso(), endDate: "", isPinned: false, isPublished: true, notify: true }}
      />
    </>
  );
}
