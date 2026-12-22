/* eslint-disable @next/next/no-img-element */
import type { ComplaintPhotoItem } from "@/server/queries/complaints";

/** Miniatur foto komplain; klik untuk membuka ukuran penuh */
export function ComplaintPhotos({ photos }: { photos: ComplaintPhotoItem[] }) {
  if (photos.length === 0) return null;
  return (
    <ul className="ticket-photos">
      {photos.map((p, i) => (
        <li key={p.id}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" title="Buka ukuran penuh">
            <img src={p.url} alt={`Foto komplain ${i + 1} dari ${photos.length}`} loading="lazy" />
          </a>
        </li>
      ))}
    </ul>
  );
}
