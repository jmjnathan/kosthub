import { FacilityForm } from "@/components/admin/master/FacilityForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { FACILITY_FORM_DEFAULTS } from "@/lib/validations/facility";

export const metadata = { title: "Tambah Fasilitas" };

export default function NewFacilityPage() {
  return (
    <>
      <PageHeader title="Tambah Fasilitas" subtitle="Isi data fasilitas baru. Kolom bertanda * wajib diisi." />
      <FacilityForm initial={FACILITY_FORM_DEFAULTS} />
    </>
  );
}
