import { ComplaintForm } from "@/components/portal/ComplaintForm";
import { PortalBackLink } from "@/components/portal/PortalBackLink";
import { PageHeader } from "@/components/ui/PageHeader";
import { requireRole } from "@/lib/auth-guard";
import { getComplaintFormData } from "@/server/queries/complaints";

export const metadata = { title: "Buat Komplain" };

export default async function NewComplaintPage() {
  const user = await requireRole("TENANT");
  const { categories, roomCode } = await getComplaintFormData(user.id);

  return (
    <>
      <PortalBackLink href="/portal/komplain" label="Komplain Saya" />
      <PageHeader title="Buat Komplain" subtitle="Kolom bertanda * wajib diisi." />
      <ComplaintForm categories={categories} roomCode={roomCode} />
    </>
  );
}
