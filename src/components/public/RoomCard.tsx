import Link from "next/link";
import { PhotoCarousel } from "@/components/ui/PhotoCarousel";
import { formatRupiah } from "@/lib/utils/format";
import type { CatalogRoom } from "@/server/queries/rooms";

/** Kartu kamar di katalog Guest (desain mobile: foto, badge Tersedia, fasilitas, harga, 2 tombol). */
export function RoomCard({ room }: { room: CatalogRoom }) {
  return (
    <article className="app-card room-card p-3 h-full flex flex-column">
      <div className="relative mb-3">
        <PhotoCarousel photos={room.photos} alt={room.title} className="room-card__img" />
        <span className="room-card__badge">Tersedia</span>
      </div>

      <h3 className="text-lg font-semibold text-900 m-0 mb-2">{room.title}</h3>

      {room.facilities.length > 0 && (
        <ul className="facility-list">
          {room.facilities.slice(0, 4).map((f) => (
            <li key={f.name}>
              <i className={f.icon ?? "pi pi-check"} aria-hidden />
              {f.name}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-auto mb-3">
        <span className="text-xl font-bold text-900">{formatRupiah(room.price)}</span>
        <span className="text-600"> / bulan</span>
      </p>

      <div className="flex gap-2">
        <Link
          href={`/kamar/${room.id}`}
          className="p-button p-component p-button-sm p-button-rounded flex-1 justify-content-center no-underline"
        >
          Detail &amp; Reservasi
        </Link>
        <Link
          href={`/survey/baru?kamar=${room.id}`}
          className="p-button p-component p-button-sm p-button-rounded p-button-outlined flex-1 justify-content-center no-underline"
        >
          Janji Survey
        </Link>
      </div>
    </article>
  );
}
