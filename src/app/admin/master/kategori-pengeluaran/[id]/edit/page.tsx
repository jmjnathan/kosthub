import { notFound } from "next/navigation";
import { ExpenseCategoryForm } from "@/components/admin/master/ExpenseCategoryForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getExpenseCategoryForEdit } from "@/server/queries/expense-categories";

export const metadata = { title: "Ubah Kategori Pengeluaran" };

export default async function EditExpenseCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = await getExpenseCategoryForEdit(id);
  if (!category) notFound();

  return (
    <>
      <PageHeader title={`Ubah Kategori ${category.name}`} subtitle="Perubahan langsung berlaku di data pengeluaran." />
      <ExpenseCategoryForm id={category.id} initial={category.values} />
    </>
  );
}
