import Link from "next/link";
import { EmptyState } from "./EmptyState";

/** Placeholder untuk halaman yang sudah ada di navigasi tapi belum dibuat. Server-safe. */
export function ComingSoon({ title, backHref }: { title: string; backHref?: string }) {
  return (
    <div className="app-card">
      <EmptyState
        icon="pi pi-hammer"
        title={`${title} — sedang dibangun`}
        description="Halaman ini sudah disiapkan di navigasi dan akan diisi pada tahap berikutnya."
        action={
          backHref && (
            <Link href={backHref} className="p-button p-component p-button-outlined p-button-sm no-underline">
              Kembali
            </Link>
          )
        }
      />
    </div>
  );
}
