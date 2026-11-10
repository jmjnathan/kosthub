import { StatCard } from "@/components/ui/StatCard";
import { formatRupiah } from "@/lib/utils/format";
import type { AdminStats } from "@/server/queries/admin";

/** Baris 4 kartu ringkasan di atas halaman admin (sesuai desain). Server-safe. */
export function AdminStatCards({ stats }: { stats: AdminStats }) {
  const occupancy = stats.totalRooms ? Math.round((stats.occupiedRooms / stats.totalRooms) * 100) : 0;

  return (
    <div className="grid mb-2">
      <div className="col-12 sm:col-6 xl:col-3">
        <StatCard
          label="Kamar Terisi"
          icon="pi pi-home"
          tone="success"
          badge={<span className="p-tag p-tag-success p-tag-rounded">{occupancy}%</span>}
          value={
            <>
              {stats.occupiedRooms}/{stats.totalRooms} <span className="text-xl font-normal">Kamar</span>
            </>
          }
        />
      </div>
      <div className="col-12 sm:col-6 xl:col-3">
        <StatCard
          label="Total Pendapatan Bulan Ini"
          icon="pi pi-money-bill"
          tone="primary"
          value={formatRupiah(stats.revenueThisMonth)}
        />
      </div>
      <div className="col-12 sm:col-6 xl:col-3">
        <StatCard label="Tagihan Belum Dibayar" icon="pi pi-credit-card" tone="success" value={stats.unpaidInvoices} />
      </div>
      <div className="col-12 sm:col-6 xl:col-3">
        <StatCard
          label="Tiket Komplain Terbuka"
          icon="pi pi-exclamation-circle"
          tone="danger"
          value={stats.openComplaints}
        />
      </div>
    </div>
  );
}
