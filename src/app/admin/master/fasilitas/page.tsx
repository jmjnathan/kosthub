import { FacilityTable } from "@/components/admin/master/FacilityTable";
import { getFacilityRows } from "@/server/queries/facilities";

export const metadata = { title: "Fasilitas" };

export default async function FacilitiesPage() {
  const rows = await getFacilityRows();
  return <FacilityTable rows={rows} />;
}
