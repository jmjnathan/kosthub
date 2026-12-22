import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";
import { OCCUPANT_GENDER } from "@/constants/status";
import { formatRupiah } from "@/lib/utils/format";
import { getPublicRoom } from "@/server/queries/rooms";

export const metadata = { title: "Detail Kamar" };

const BUTTON = "p-button p-component w-full justify-content-center no-underline";

export default async function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await getPublicRoom(id);
  if (!room) notFound();

  return (
    <>
      <Link href="/" className="portal-back no-underline">
        <i className="pi pi-arrow-left" aria-hidden />
        Katalog Kamar
      </Link>
      <PageHeader title={room.title} />

      <div className="grid">
        <div className="col-12 lg:col-7 flex flex-column gap-3">
          <PhotoCarousel photos={room.photos} alt={room.title} className="room-detail__img" />
          {room.description && (
            <section className="app-card detail-card">
              <h2 className="detail-card__title">Tentang Kamar</h2>
              <p className="m-0 line-height-3 white-space-pre-line ticket-text">{room.description}</p>
            </section>
          )}
          <Facilities title="Fasilitas Kamar" items={room.facilities} />
          <Facilities title="Fasilitas Bersama" items={room.sharedFacilities} />
        </div>

        <div className="col-12 lg:col-5">
          <section className="app-card detail-card">
            <p className="mt-0 mb-3">
              <span className="text-3xl font-bold text-900">{formatRupiah(room.price)}</span>
              <span className="text-600"> / bulan</span>
            </p>
            <dl className="detail-list mb-4">
              <dt>Status</dt>
              <dd className={room.available ? "text-green-600" : "text-red-500"}>{room.available ? "Tersedia" : "Tidak tersedia"}</dd>
              <dt>Tipe</dt>
              <dd>{room.typeName}</dd>
              <dt>Lantai</dt>
              <dd>{room.floor}</dd>
              {room.sizeSqm && (
                <>
                  <dt>Luas</dt>
                  <dd>{room.sizeSqm} m²</dd>
                </>
              )}
              <dt>Penghuni</dt>
              <dd>{OCCUPANT_GENDER[room.occupantGender]}</dd>
            </dl>
            {room.available ? (
              <div className="flex flex-column gap-2">
                <Link href={`/reservasi?kamar=${room.id}`} className={BUTTON}>
                  <i className="pi pi-bookmark mr-2" aria-hidden />
                  Reservasi Kamar
                </Link>
                <Link href={`/survey/baru?kamar=${room.id}`} className={`${BUTTON} p-button-outlined`}>
                  Janji Survey
                </Link>
              </div>
            ) : (
              <Link href="/" className={`${BUTTON} p-button-outlined`}>
                Lihat Kamar Lain
              </Link>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function Facilities({ title, items }: { title: string; items: { name: string; icon: string | null }[] }) {
  if (items.length === 0) return null;
  return (
    <section className="app-card detail-card">
      <h2 className="detail-card__title">{title}</h2>
      <ul className="facility-list">
        {items.map((f) => (
          <li key={f.name}>
            <i className={f.icon ?? "pi pi-check"} aria-hidden />
            {f.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
