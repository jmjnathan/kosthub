import { HouseRuleTable } from "@/components/admin/master/HouseRuleTable";
import { getHouseRuleRows } from "@/server/queries/house-rules";

export const metadata = { title: "Aturan Kos" };

export default async function HouseRulesPage() {
  const rows = await getHouseRuleRows();
  return <HouseRuleTable rows={rows} />;
}
