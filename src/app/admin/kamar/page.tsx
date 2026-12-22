import { RoomTable } from "@/components/admin/RoomTable";
import { getAdminRooms } from "@/server/queries/rooms";

export const metadata = { title: "Manajemen Kamar" };

// Template halaman daftar: ambil data di server, serahkan ke tabel (lihat components/crud/ResourceTable.tsx)
export default async function AdminRoomsPage() {
  const rooms = await getAdminRooms();
  return <RoomTable rooms={rooms} />;
}
