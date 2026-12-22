import Link from "next/link";
import { notFound } from "next/navigation";
import { ReservationDetailActions } from "@/components/admin/ReservationDetailActions";
import { InfoNote } from "@/components/ui/InfoNote";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { GENDER } from "@/constants/status";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { durationLabel } from "@/lib/validations/reservation";
import { getReservationDetail } from "@/server/queries/reservations";

export const metadata = { title: "Detail Reservasi" };

const longDate = (iso: string) => formatDate(iso, { day: "numeric", month: "long", year: "numeric" });
const dash = <span className="text-400 font-normal">—</span>;

export default async function ReservationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await getReservationDetail(id);
  if (!r) notFound();

  const target = {
    id: r.id,
    code: r.code,
    status: r.status,
    fullName: r.fullName,
    roomCode: r.roomCode,
    moveInDate: r.moveInDate,
  };
  const notes = [
    ...(r.status === "PENDING" && r.room.status !== "AVAILABLE" ? [`Kamar ${r.roomCode} sudah tidak tersedia, jadi belum bisa disetujui.`] : []),
    ...(r.competitors > 0 ? [`Ada ${r.competitors} reservasi lain yang menunggu untuk kamar ini.`] : []),
  ];

  return (
    <>
      <PageHeader
        title={`Reservasi ${r.fullName}`}
        subtitle={`${r.code} · Kamar ${r.roomCode}`}
        actions={<ReservationDetailActions reservation={target} />}
      />
      {notes.length > 0 && <InfoNote icon="pi pi-info-circle" title="Perlu diperhatikan" items={notes} className="mb-3" />}

      <div className="grid">
        <section className="col-12 lg:col-6">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">
              Reservasi
              <StatusBadge kind="reservation" value={r.status} />
            </h2>
            <dl className="detail-list">
              <dt>Kamar</dt>
              <dd>
                {r.roomCode} · {r.room.typeName}
                <span className="block text-sm text-500 font-normal">{formatRupiah(r.room.price)} / bulan</span>
              </dd>
              <dt>Tanggal Masuk</dt>
              <dd>{longDate(r.moveInDate)}</dd>
              <dt>Lama Sewa</dt>
              <dd>{durationLabel(r.durationMonths)}</dd>
              <dt>Diajukan</dt>
              <dd>{longDate(r.createdAt)}</dd>
              {r.holdUntil && (
                <>
                  <dt>Kamar Ditahan Sampai</dt>
                  <dd>{longDate(r.holdUntil)}</dd>
                </>
              )}
              {r.lease && (
                <>
                  <dt>Kontrak</dt>
                  <dd>
                    <Link href={`/admin/kontrak/${r.lease.id}`} className="no-underline">
                      {r.lease.contractNumber}
                    </Link>
                  </dd>
                </>
              )}
              {r.reason && (
                <>
                  <dt>Alasan</dt>
                  <dd className="white-space-pre-line">{r.reason}</dd>
                </>
              )}
              <dt>Catatan Pemesan</dt>
              <dd className="white-space-pre-line">{r.notes ?? dash}</dd>
            </dl>
          </div>
        </section>

        <section className="col-12 lg:col-6">
          <div className="app-card detail-card h-full">
            <h2 className="detail-card__title">Pemesan</h2>
            <dl className="detail-list">
              <dt>Nama</dt>
              <dd>{r.fullName}</dd>
              <dt>Jenis Kelamin</dt>
              <dd>{r.gender ? GENDER[r.gender] : dash}</dd>
              <dt>No. HP</dt>
              <dd>{r.phone}</dd>
              <dt>Email</dt>
              <dd>{r.email}</dd>
              <dt>Username</dt>
              <dd>{r.username ?? dash}</dd>
              <dt>Syarat &amp; Ketentuan</dt>
              <dd>{r.terms ? `Disetujui ${formatDate(r.terms.acceptedAt)} (versi ${r.terms.version})` : dash}</dd>
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}
