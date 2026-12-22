import { LeaseTable } from "@/components/admin/LeaseTable";
import { getLeaseRows } from "@/server/queries/leases";

export const metadata = { title: "Kontrak" };

export default async function AdminLeasesPage() {
  const rows = await getLeaseRows();
  return <LeaseTable rows={rows} />;
}
