import { ExpenseCategoryForm } from "@/components/admin/master/ExpenseCategoryForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { EXPENSE_CATEGORY_FORM_DEFAULTS } from "@/lib/validations/expense-category";

export const metadata = { title: "Tambah Kategori Pengeluaran" };

export default function NewExpenseCategoryPage() {
  return (
    <>
      <PageHeader title="Tambah Kategori Pengeluaran" subtitle="Isi data kategori baru. Kolom bertanda * wajib diisi." />
      <ExpenseCategoryForm initial={EXPENSE_CATEGORY_FORM_DEFAULTS} />
    </>
  );
}
