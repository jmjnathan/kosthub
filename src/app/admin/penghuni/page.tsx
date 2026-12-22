import { TenantTable } from "@/components/admin/TenantTable";
import { getTenantRows } from "@/server/queries/tenants";

export const metadata = { title: "Penghuni" };

export default async function AdminTenantsPage() {
  const rows = await getTenantRows();
  return <TenantTable rows={rows} />;
}
