import { ReservationTable } from "@/components/admin/ReservationTable";
import { getReservationRows } from "@/server/queries/reservations";

export const metadata = { title: "Reservasi" };

export default async function AdminReservationsPage() {
  return <ReservationTable rows={await getReservationRows()} />;
}
