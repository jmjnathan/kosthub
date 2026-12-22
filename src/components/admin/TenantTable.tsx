"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { activeStatusColumn, activeStatusFilter } from "@/components/crud/presets";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { TENANT_LEASE_STATE } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import { deleteTenantAction } from "@/server/actions/tenants";
import type { TenantRow } from "@/server/queries/tenants";

const detailHref = (r: TenantRow) => `/admin/penghuni/${r.id}`;

const columns: ResourceColumn<TenantRow>[] = [
  {
    field: "name",
    header: "Nama Penghuni",
    sortable: true,
    body: (r) => (
      <Link href={detailHref(r)} className="no-underline text-color hover:text-primary">
        <span className="block font-medium">{r.name}</span>
        <span className="block text-sm text-500">@{r.username}</span>
      </Link>
    ),
  },
  { field: "username", header: "Username", hidden: true },
  {
    field: "phone",
    header: "Kontak",
    body: (r) => (
      <>
        <span className="block">{r.phone || "—"}</span>
        <span className="block text-sm text-500">{r.email}</span>
      </>
    ),
  },
  { field: "email", header: "Email", hidden: true },
  {
    field: "roomCode",
    header: "Kamar",
    sortable: true,
    body: (r) => (r.roomCode ? <span className="font-medium">{r.roomCode}</span> : <span className="text-400">—</span>),
  },
  {
    field: "leaseState",
    header: "Kontrak",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <StatusBadge kind="tenantLease" value={r.leaseState} />
        {r.leaseEnd && <span className="block text-sm text-500 mt-1">s.d. {formatDate(r.leaseEnd)}</span>}
      </>
    ),
    exportValue: (r) => TENANT_LEASE_STATE[r.leaseState].label,
  },
  activeStatusColumn<TenantRow>(),
];

const filters: ResourceFilter<TenantRow>[] = [
  {
    field: "leaseState",
    placeholder: "Semua Kontrak",
    options: Object.entries(TENANT_LEASE_STATE).map(([value, meta]) => ({ value, label: meta.label })),
  },
  { ...activeStatusFilter<TenantRow>(), placeholder: "Semua Status Akun" },
];

export function TenantTable({ rows }: { rows: TenantRow[] }) {
  const router = useRouter();

  return (
    <ResourceTable
      title="Penghuni"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari nama, no. HP, email, kamar…"
      itemLabel={(r) => `penghuni ${r.name}`}
      createHref="/admin/penghuni/baru"
      createLabel="Tambah Penghuni"
      editHref={(r) => `/admin/penghuni/${r.id}/edit`}
      deleteAction={deleteTenantAction}
      canDelete={(r) => !r.hasHistory}
      deleteMessage={(r) => `Hapus penghuni ${r.name} beserta akun login-nya?`}
      rowActions={(r) => [
        { label: "Lihat Detail", icon: "pi pi-eye", command: () => router.push(detailHref(r)) },
        ...(r.leaseState === "NONE"
          ? [{ label: "Buat Kontrak", icon: "pi pi-file-edit", command: () => router.push(`/admin/kontrak/baru?penghuni=${r.id}`) }]
          : []),
      ]}
      exportFileName="penghuni"
      info={{
        title: "Tentang data penghuni",
        items: [
          "Penghuni login ke Portal Penghuni dengan username & kata sandi yang dibuat di sini.",
          "Penghuni yang sudah punya kontrak atau tagihan tidak bisa dihapus. Nonaktifkan akunnya saja.",
        ],
      }}
      emptyTitle="Belum ada penghuni"
    />
  );
}
