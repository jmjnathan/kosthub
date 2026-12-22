import { HouseRuleForm } from "@/components/admin/master/HouseRuleForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { HOUSE_RULE_FORM_DEFAULTS } from "@/lib/validations/house-rule";

export const metadata = { title: "Tambah Aturan Kos" };

export default function NewHouseRulePage() {
  return (
    <>
      <PageHeader title="Tambah Aturan Kos" subtitle="Isi aturan baru. Kolom bertanda * wajib diisi." />
      <HouseRuleForm initial={HOUSE_RULE_FORM_DEFAULTS} />
    </>
  );
}
