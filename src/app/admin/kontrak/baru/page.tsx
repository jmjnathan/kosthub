import { LeaseForm } from "@/components/admin/LeaseForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { todayIso } from "@/lib/utils/date";
import { LEASE_FORM_DEFAULTS, LEASE_LIMITS } from "@/lib/validations/lease";
import { getLeaseFormOptions } from "@/server/queries/leases";
import { getReservationForLease } from "@/server/queries/reservations";

export const metadata = { title: "Buat Kontrak" };

type Props = {
  /**
   * ?penghuni=<id>&kamar=<id> → langsung terpilih (dari halaman detail penghuni / kamar)
   * ?reservasi=<id> → terisi dari reservasi yang disetujui
   */
  searchParams: Promise<{ penghuni?: string; kamar?: string; reservasi?: string }>;
};

export default async function NewLeasePage({ searchParams }: Props) {
  const { penghuni, kamar, reservasi } = await searchParams;
  const [{ tenants, rooms }, reservation] = await Promise.all([
    getLeaseFormOptions(),
    reservasi ? getReservationForLease(reservasi) : null,
  ]);

  const startDate = reservation?.startDate ?? todayIso();
  const tenant = tenants.find((t) => t.id === (reservation?.tenantId ?? penghuni));
  const room = rooms.find((r) => r.id === (reservation?.roomId ?? kamar));

  return (
    <>
      <PageHeader title="Buat Kontrak" subtitle={reservation ? `Dari reservasi ${reservation.code}. Periksa isiannya, lalu simpan.` : "Tempatkan penghuni di kamar. Kolom bertanda * wajib diisi."} />
      <LeaseForm
        initial={{
          ...LEASE_FORM_DEFAULTS,
          tenantId: tenant?.id ?? "",
          roomId: room?.id ?? "",
          monthlyRent: room?.price ?? null,
          depositAmount: room?.price ?? null,
          startDate,
          billingDay: Math.min(Number(startDate.slice(8, 10)), LEASE_LIMITS.billingDayMax),
          ...(reservation && {
            term: reservation.durationMonths > 1 ? ("FIXED" as const) : ("MONTHLY" as const),
            durationMonths: reservation.durationMonths,
          }),
        }}
        tenants={tenants}
        rooms={rooms}
      />
    </>
  );
}
