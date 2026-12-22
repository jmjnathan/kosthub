import { notFound } from "next/navigation";
import { LeaseForm } from "@/components/admin/LeaseForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getLeaseForEdit, getLeaseFormOptions } from "@/server/queries/leases";

export const metadata = { title: "Ubah Kontrak" };

type Props = {
  params: Promise<{ id: string }>;
  /** ?kembali=detail → setelah simpan/batal kembali ke halaman detail, bukan daftar */
  searchParams: Promise<{ kembali?: string }>;
};

export default async function EditLeasePage({ params, searchParams }: Props) {
  const [{ id }, { kembali }] = await Promise.all([params, searchParams]);
  const lease = await getLeaseForEdit(id); // kontrak yang sudah selesai tidak bisa diubah → 404
  if (!lease) notFound();

  const { tenants, rooms } = await getLeaseFormOptions({
    tenantId: lease.values.tenantId,
    roomId: lease.values.roomId,
  });

  return (
    <>
      <PageHeader
        title={`Ubah Kontrak ${lease.contractNumber}`}
        subtitle={
          lease.partiesLocked
            ? "Kontrak aktif: ketentuan sewa berikutnya mengikuti perubahan ini. Tagihan yang sudah terbit tidak berubah."
            : "Kontrak belum aktif: penghuni, kamar, dan tanggal mulai masih bisa diganti."
        }
      />
      <LeaseForm
        leaseId={lease.id}
        initial={lease.values}
        partiesLocked={lease.partiesLocked}
        depositLocked={lease.depositLocked}
        tenants={tenants}
        rooms={rooms}
        backHref={kembali === "detail" ? `/admin/kontrak/${lease.id}` : undefined}
      />
    </>
  );
}
