import { notFound } from "next/navigation";
import { HouseRuleForm } from "@/components/admin/master/HouseRuleForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getHouseRuleForEdit } from "@/server/queries/house-rules";

export const metadata = { title: "Ubah Aturan Kos" };

export default async function EditHouseRulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rule = await getHouseRuleForEdit(id);
  if (!rule) notFound();

  return (
    <>
      <PageHeader title="Ubah Aturan Kos" subtitle={rule.title} />
      <HouseRuleForm id={rule.id} initial={rule.values} />
    </>
  );
}
