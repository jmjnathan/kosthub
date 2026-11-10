export type StatTone = "primary" | "success" | "info" | "warning" | "danger";

type StatCardProps = {
  label: string;
  value: React.ReactNode;
  icon?: string;
  /** Warna kotak ikon */
  tone?: StatTone;
  /** Elemen kecil di pojok kanan atas, mis. <Tag value="Sukses" severity="success" /> */
  badge?: React.ReactNode;
  /** Teks kecil di bawah nilai, mis. "+3 dari bulan lalu" */
  hint?: string;
};

/** Kartu KPI dashboard (okupansi, pendapatan, tunggakan). Server-safe. */
export function StatCard({ label, value, icon, tone = "primary", badge, hint }: StatCardProps) {
  return (
    <div className="app-card p-3 lg:p-4 h-full">
      <div className="flex justify-content-between align-items-start gap-2 mb-3">
        {icon && (
          <span className={`stat-icon tone-${tone}`}>
            <i className={icon} aria-hidden />
          </span>
        )}
        {badge}
      </div>
      <span className="block text-700 mb-1">{label}</span>
      <div className="text-900 font-bold text-3xl line-height-2">{value}</div>
      {hint && <span className="block text-500 text-sm mt-2">{hint}</span>}
    </div>
  );
}
