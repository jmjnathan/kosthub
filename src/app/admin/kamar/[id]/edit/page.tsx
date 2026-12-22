import { notFound } from "next/navigation";
import { RoomForm } from "@/components/admin/RoomForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getRoomForEdit, getRoomFormOptions } from "@/server/queries/rooms";

export const metadata = { title: "Ubah Kamar" };

export default async function EditRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await getRoomForEdit(id);
  if (!room) notFound();

  const { roomTypes, facilities } = await getRoomFormOptions({
    roomTypeId: room.values.roomTypeId,
    facilityIds: room.values.facilityIds,
  });
  return (
    <>
      <PageHeader title={`Ubah Kamar ${room.code}`} subtitle="Perubahan langsung berlaku di tabel dan katalog." />
      <RoomForm
        roomId={room.id}
        initial={room.values}
        lockedStatus={room.lockedStatus}
        initialPhotos={room.photos}
        roomTypes={roomTypes}
        facilities={facilities}
      />
    </>
  );
}
