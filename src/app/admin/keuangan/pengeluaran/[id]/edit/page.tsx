import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/admin/ExpenseForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getExpenseCategoryOptions, getExpenseForEdit } from "@/server/queries/expenses";

export const metadata = { title: "Ubah Pengeluaran" };

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const expense = await getExpenseForEdit(id);
  if (!expense) notFound();
  const categories = await getExpenseCategoryOptions(expense.values.categoryId);

  return (
    <>
      <PageHeader title="Ubah Pengeluaran" subtitle={expense.values.description} />
      <ExpenseForm expenseId={expense.id} initial={expense.values} categories={categories} receiptUrl={expense.receiptUrl} />
    </>
  );
}
