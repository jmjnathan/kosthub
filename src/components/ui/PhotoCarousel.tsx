"use client";

/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import { RoomThumb } from "@/components/ui/RoomThumb";

type PhotoCarouselProps = {
  photos: string[];
  alt: string;
  /** Ukuran & sudut bingkai, mis. "room-card__img" */
  className?: string;
};

/**
 * Geser-geser foto: swipe di HP (scroll-snap), tombol panah di laptop, titik penanda posisi.
 * 0–1 foto → tampil seperti RoomThumb biasa (tanpa kontrol).
 */
export function PhotoCarousel({ photos, alt, className = "" }: PhotoCarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Tujuan geser dari tombol panah. Selama animasi berjalan, posisi scroll belum sampai,
  // jadi indeks diambil dari sini agar klik beruntun tetap maju/mundur satu per satu.
  const target = useRef<number | null>(null);

  if (photos.length <= 1) return <RoomThumb src={photos[0] ?? null} alt={alt} className={className} />;

  function go(to: number) {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, to));
    target.current = next;
    setIndex(next);
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  }

  return (
    <div className={`photo-carousel ${className}`} role="group" aria-roledescription="carousel" aria-label={`Foto ${alt}`}>
      <div
        ref={track}
        className="photo-carousel__track"
        onScroll={(e) => {
          const el = e.currentTarget;
          const position = el.scrollLeft / el.clientWidth;
          if (target.current !== null) {
            if (Math.abs(position - target.current) < 0.05) target.current = null; // animasi selesai
            return;
          }
          setIndex(Math.round(position));
        }}
        // Digeser langsung oleh pengguna: ikuti posisi scroll lagi
        onPointerDown={() => (target.current = null)}
        onTouchStart={() => (target.current = null)}
        onWheel={() => (target.current = null)}
      >
        {photos.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={`${alt} — foto ${i + 1} dari ${photos.length}`}
            loading={i === 0 ? "eager" : "lazy"}
            draggable={false}
          />
        ))}
      </div>

      <button
        type="button"
        className="photo-carousel__nav is-prev"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label="Foto sebelumnya"
      >
        <i className="pi pi-chevron-left" aria-hidden />
      </button>
      <button
        type="button"
        className="photo-carousel__nav is-next"
        onClick={() => go(index + 1)}
        disabled={index === photos.length - 1}
        aria-label="Foto berikutnya"
      >
        <i className="pi pi-chevron-right" aria-hidden />
      </button>

      <div className="photo-carousel__dots" aria-hidden>
        {photos.map((src, i) => (
          <span key={src} className={i === index ? "is-active" : undefined} />
        ))}
      </div>
    </div>
  );
}
