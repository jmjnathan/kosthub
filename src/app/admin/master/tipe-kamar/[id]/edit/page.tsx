import { notFound } from "next/navigation";
import { RoomTypeForm } from "@/components/admin/master/RoomTypeForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getInRoomFacilityOptions } from "@/server/queries/facilities";
import { getRoomTypeForEdit } from "@/server/queries/room-types";

export const metadata = { title: "Ubah Tipe Kamar" };

export default async function EditRoomTypePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const type = await getRoomTypeForEdit(id);
  if (!type) notFound();

  const facilities = await getInRoomFacilityOptions(type.values.facilityIds);
  return (
    <>
      <PageHeader title={`Ubah Tipe ${type.name}`} subtitle="Perubahan berlaku untuk semua kamar bertipe ini." />
      <RoomTypeForm id={type.id} initial={type.values} roomCount={type.roomCount} facilities={facilities} />
    </>
  );
}
