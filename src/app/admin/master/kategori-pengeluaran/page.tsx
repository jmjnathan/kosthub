import { ExpenseCategoryTable } from "@/components/admin/master/ExpenseCategoryTable";
import { getExpenseCategoryRows } from "@/server/queries/expense-categories";

export const metadata = { title: "Kategori Pengeluaran" };

export default async function ExpenseCategoriesPage() {
  const rows = await getExpenseCategoryRows();
  return <ExpenseCategoryTable rows={rows} />;
}
