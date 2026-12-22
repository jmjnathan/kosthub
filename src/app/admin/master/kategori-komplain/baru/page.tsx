import { ComplaintCategoryForm } from "@/components/admin/master/ComplaintCategoryForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { COMPLAINT_CATEGORY_FORM_DEFAULTS } from "@/lib/validations/complaint-category";

export const metadata = { title: "Tambah Kategori Komplain" };

export default function NewComplaintCategoryPage() {
  return (
    <>
      <PageHeader title="Tambah Kategori Komplain" subtitle="Isi data kategori baru. Kolom bertanda * wajib diisi." />
      <ComplaintCategoryForm initial={COMPLAINT_CATEGORY_FORM_DEFAULTS} />
    </>
  );
}
