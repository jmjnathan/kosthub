"use client";

/**
 * Potongan kolom & filter yang berulang di tabel admin, agar tampilannya seragam di semua menu.
 *
 * const columns = [ { field: "name", header: "Nama" }, activeStatusColumn<Row>() ];
 * const filters = [ activeStatusFilter<Row>() ];
 */

import type { ResourceColumn, ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ACTIVE_STATUS, type ActiveStatus } from "@/constants/status";
import { DEFAULT_ICON } from "@/constants/icons";

type WithActiveStatus = { id: string; status: ActiveStatus };

/** Kolom Status Aktif/Nonaktif (field `status` berisi "ACTIVE" | "INACTIVE") */
export function activeStatusColumn<T extends WithActiveStatus>(): ResourceColumn<T> {
  return {
    field: "status" as Extract<keyof T, string>,
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="active" value={r.status} />,
    exportValue: (r) => ACTIVE_STATUS[r.status].label,
    style: { width: "8rem" },
  };
}

/** Filter "Semua Status" → Aktif / Nonaktif */
export function activeStatusFilter<T extends WithActiveStatus>(): ResourceFilter<T> {
  return {
    field: "status" as Extract<keyof T, string>,
    placeholder: "Semua Status",
    options: Object.entries(ACTIVE_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  };
}

/** Isi sel: ikon dalam kotak kecil + nama (fasilitas, kategori komplain) */
export function IconName({ icon, name }: { icon: string | null; name: string }) {
  return (
    <span className="icon-name">
      <span className="icon-name__icon" aria-hidden>
        <i className={icon ?? DEFAULT_ICON} />
      </span>
      <span className="font-medium">{name}</span>
    </span>
  );
}

/** Angka pemakaian, "—" jika nol: "8 kamar" */
export function countLabel(count: number, unit: string) {
  return count > 0 ? `${count.toLocaleString("id-ID")} ${unit}` : "—";
}
