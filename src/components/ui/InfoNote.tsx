type InfoNoteProps = {
  title: string;
  /** Poin-poin singkat di bawah judul */
  items?: string[];
  /** Ikon PrimeIcons, default bola lampu */
  icon?: string;
  className?: string;
};

/**
 * Kotak tips kecil: badge ikon bulat + judul + poin, warnanya mengikuti warna tema.
 * Dipakai di bawah filter halaman daftar agar user tahu cara kerja filter/tabel.
 * Server-safe: jangan impor helper dari primereact (modul klien) di sini.
 */
export function InfoNote({ title, items = [], icon = "pi pi-lightbulb", className }: InfoNoteProps) {
  return (
    <div className={className ? `info-note ${className}` : "info-note"} role="note">
      <span className="info-note__icon" aria-hidden>
        <i className={icon} />
      </span>
      <div className="min-w-0">
        <div className="info-note__title">{title}</div>
        {items.length > 0 && (
          <ul className="info-note__list">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
