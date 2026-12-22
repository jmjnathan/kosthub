export type StatTone = "primary" | "success" | "info" | "warning" | "danger";

type StatCardProps = {
  label: string;
  value: React.ReactNode;
  icon?: string;
  /** Warna kotak ikon */
  tone?: StatTone;
  /** Teks kecil di bawah nilai, mis. "+3 dari bulan lalu" */
  hint?: string;
};

/**
 * Kartu KPI dashboard (okupansi, pendapatan, tunggakan). Server-safe.
 *   [ikon]  Label
 *   [    ]  Nilai
 */
export function StatCard({ label, value, icon, tone = "primary", hint }: StatCardProps) {
  return (
    <div className="app-card p-3 lg:p-4 h-full flex align-items-center gap-3">
      {icon && (
        <span className={`stat-icon tone-${tone} flex-shrink-0`}>
          <i className={icon} aria-hidden />
        </span>
      )}
      <div className="flex-1 min-w-0">
        <span className="block text-700 mb-1">{label}</span>
        <div className="text-900 font-bold text-3xl line-height-2">{value}</div>
        {hint && <span className="block text-500 text-sm mt-2">{hint}</span>}
      </div>
    </div>
  );
}
