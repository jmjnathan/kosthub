import { ComplaintTable } from "@/components/admin/ComplaintTable";
import { getAdminOptions, getComplaintRows } from "@/server/queries/complaints";

export const metadata = { title: "Tiket Komplain" };

export default async function AdminComplaintsPage() {
  const [rows, admins] = await Promise.all([getComplaintRows(), getAdminOptions()]);
  return <ComplaintTable rows={rows} admins={admins} />;
}
