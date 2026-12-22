import { RoomForm } from "@/components/admin/RoomForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { ROOM_FORM_DEFAULTS } from "@/lib/validations/room";
import { getRoomFormOptions } from "@/server/queries/rooms";

export const metadata = { title: "Tambah Kamar" };

export default async function NewRoomPage() {
  const { roomTypes, facilities } = await getRoomFormOptions();
  return (
    <>
      <PageHeader title="Tambah Kamar" subtitle="Isi data kamar baru. Kolom bertanda * wajib diisi." />
      <RoomForm initial={ROOM_FORM_DEFAULTS} roomTypes={roomTypes} facilities={facilities} />
    </>
  );
}
