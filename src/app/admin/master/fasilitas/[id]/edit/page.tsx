import { notFound } from "next/navigation";
import { FacilityForm } from "@/components/admin/master/FacilityForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getFacilityForEdit } from "@/server/queries/facilities";

export const metadata = { title: "Ubah Fasilitas" };

export default async function EditFacilityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const facility = await getFacilityForEdit(id);
  if (!facility) notFound();

  return (
    <>
      <PageHeader
        title={`Ubah Fasilitas ${facility.name}`}
        subtitle="Perubahan langsung berlaku di tipe kamar, kamar, dan katalog."
      />
      <FacilityForm
        id={facility.id}
        initial={facility.values}
        usage={{ typeCount: facility.typeCount, roomCount: facility.roomCount }}
      />
    </>
  );
}
