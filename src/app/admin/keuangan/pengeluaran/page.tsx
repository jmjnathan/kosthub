import { ExpenseTable } from "@/components/admin/ExpenseTable";
import { getExpenseRows } from "@/server/queries/expenses";

export const metadata = { title: "Pengeluaran" };

export default async function ExpensesPage() {
  return <ExpenseTable rows={await getExpenseRows()} />;
}
