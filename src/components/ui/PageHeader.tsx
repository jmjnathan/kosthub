type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Tombol aksi di kanan, mis. <Button label="Tambah Kamar" /> */
  actions?: React.ReactNode;
};

/** Judul halaman + aksi. Server-safe. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-column md:flex-row md:align-items-center md:justify-content-between gap-3 mb-4">
      <div>
        <h1 className="text-2xl font-semibold text-900 m-0">{title}</h1>
        {subtitle && <p className="text-600 mt-1 mb-0">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}
