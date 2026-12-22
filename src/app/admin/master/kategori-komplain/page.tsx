import { ComplaintCategoryTable } from "@/components/admin/master/ComplaintCategoryTable";
import { getComplaintCategoryRows } from "@/server/queries/complaint-categories";

export const metadata = { title: "Kategori Komplain" };

export default async function ComplaintCategoriesPage() {
  const rows = await getComplaintCategoryRows();
  return <ComplaintCategoryTable rows={rows} />;
}
