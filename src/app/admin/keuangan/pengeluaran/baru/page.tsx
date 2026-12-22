import { ExpenseForm } from "@/components/admin/ExpenseForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { todayIso } from "@/lib/utils/date";
import { EXPENSE_FORM_DEFAULTS } from "@/lib/validations/expense";
import { getExpenseCategoryOptions } from "@/server/queries/expenses";

export const metadata = { title: "Catat Pengeluaran" };

export default async function NewExpensePage() {
  const categories = await getExpenseCategoryOptions();
  return (
    <>
      <PageHeader title="Catat Pengeluaran" subtitle="Kolom bertanda * wajib diisi." />
      <ExpenseForm initial={{ ...EXPENSE_FORM_DEFAULTS, expenseDate: todayIso() }} categories={categories} />
    </>
  );
}
