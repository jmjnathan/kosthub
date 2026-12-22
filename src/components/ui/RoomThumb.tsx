/* eslint-disable @next/next/no-img-element */

type RoomThumbProps = {
  src: string | null;
  alt: string;
  className?: string;
};

/** Foto kamar dengan fallback ikon jika belum ada foto. Server-safe. */
export function RoomThumb({ src, alt, className = "" }: RoomThumbProps) {
  if (!src) {
    return (
      <span className={`room-thumb room-thumb--empty ${className}`} role="img" aria-label={`${alt} (belum ada foto)`}>
        <i className="pi pi-image" aria-hidden />
      </span>
    );
  }
  return <img src={src} alt={alt} className={`room-thumb ${className}`} loading="lazy" />;
}
