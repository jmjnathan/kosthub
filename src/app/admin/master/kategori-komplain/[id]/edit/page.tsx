import { notFound } from "next/navigation";
import { ComplaintCategoryForm } from "@/components/admin/master/ComplaintCategoryForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getComplaintCategoryForEdit } from "@/server/queries/complaint-categories";

export const metadata = { title: "Ubah Kategori Komplain" };

export default async function EditComplaintCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = await getComplaintCategoryForEdit(id);
  if (!category) notFound();

  return (
    <>
      <PageHeader title={`Ubah Kategori ${category.name}`} subtitle="Perubahan langsung berlaku di tiket komplain." />
      <ComplaintCategoryForm id={category.id} initial={category.values} />
    </>
  );
}
