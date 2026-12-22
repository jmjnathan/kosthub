import { RoomTypeForm } from "@/components/admin/master/RoomTypeForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { ROOM_TYPE_FORM_DEFAULTS } from "@/lib/validations/room-type";
import { getInRoomFacilityOptions } from "@/server/queries/facilities";

export const metadata = { title: "Tambah Tipe Kamar" };

export default async function NewRoomTypePage() {
  const facilities = await getInRoomFacilityOptions();
  return (
    <>
      <PageHeader title="Tambah Tipe Kamar" subtitle="Isi data tipe kamar baru. Kolom bertanda * wajib diisi." />
      <RoomTypeForm initial={ROOM_TYPE_FORM_DEFAULTS} facilities={facilities} />
    </>
  );
}
