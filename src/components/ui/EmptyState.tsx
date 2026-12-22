type EmptyStateProps = {
  title?: string;
  description?: string;
  icon?: string;
  action?: React.ReactNode;
};

/** Tampilan saat data kosong (tabel, daftar tagihan, katalog kamar). Server-safe. */
export function EmptyState({
  title = "Belum ada data",
  description,
  icon = "pi pi-inbox",
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-column align-items-center text-center py-6 px-3">
      <span className="empty-state__icon flex align-items-center justify-content-center border-circle w-4rem h-4rem mb-3">
        <i className={`${icon} text-primary text-2xl`} aria-hidden />
      </span>
      <p className="text-900 font-medium m-0">{title}</p>
      {description && <p className="text-600 mt-1 mb-0 max-w-25rem">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
