import { Children } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Tombol aksi di kanan judul, MAKSIMAL 3 (mis. Export + Tambah). Aksi lain taruh di menu ⋮ tabel. */
  actions?: React.ReactNode;
};

const MAX_ACTIONS = 3;

/** Judul halaman (tebal) + tombol aksi di kanan. Server-safe. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  const buttons = Children.toArray(actions);
  if (process.env.NODE_ENV !== "production" && buttons.length > MAX_ACTIONS) {
    console.warn(`PageHeader "${title}": maksimal ${MAX_ACTIONS} tombol, ada ${buttons.length}.`);
  }

  return (
    <div className="page-header">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="text-600 mt-1 mb-0">{subtitle}</p>}
      </div>
      {buttons.length > 0 && <div className="page-actions">{buttons.slice(0, MAX_ACTIONS)}</div>}
    </div>
  );
}
