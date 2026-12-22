import { RoomTypeTable } from "@/components/admin/master/RoomTypeTable";
import { getRoomTypeRows } from "@/server/queries/room-types";

export const metadata = { title: "Tipe Kamar" };

export default async function RoomTypesPage() {
  const rows = await getRoomTypeRows();
  return <RoomTypeTable rows={rows} />;
}
