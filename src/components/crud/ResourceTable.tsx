"use client";

/**
 * TEMPLATE HALAMAN DAFTAR ADMIN (acuan: Manajemen Kamar)
 * ------------------------------------------------------
 * Untuk membuat menu baru (mis. Master Data → Tipe Kamar), cukup 4 file:
 *
 *   1. src/server/queries/<resource>.ts   → fungsi getXxxRows(): ambil data + ubah ke tipe baris (DTO)
 *   2. src/server/actions/<resource>.ts   → deleteXxxAction(id): requireRole("ADMIN") + logActivity
 *   3. src/components/admin/XxxTable.tsx  → definisi kolom + <ResourceTable ... />
 *   4. src/app/admin/<menu>/page.tsx      → `const rows = await getXxxRows(); return <XxxTable rows={rows} />`
 *
 * Contoh lengkap: RoomTable.tsx, rooms.ts (queries & actions), app/admin/kamar/page.tsx.
 *
 * Tata letak kolom (hasil audit): [centang] [Aksi] [kolom data...] — tanpa kolom nomor urut.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { AppDataTable } from "@/components/ui/AppDataTable";
import { RowActions } from "@/components/ui/RowActions";
import { useConfirm } from "@/composables/useConfirm";
import { useToast } from "@/composables/useToast";
import { downloadCsv } from "@/lib/utils/export";
import type { ActionResult } from "@/types/action";

export type ResourceColumn<T> = {
  field: Extract<keyof T, string>;
  header: string;
  sortable?: boolean;
  /** Tampilan sel kustom; default menampilkan nilai field apa adanya */
  body?: (row: T) => React.ReactNode;
  /** Nilai saat export; default nilai field mentah */
  exportValue?: (row: T) => string | number | null | undefined;
  /** false = kolom tidak ikut di-export */
  exportable?: boolean;
  style?: React.CSSProperties;
};

type ResourceTableProps<T extends { id: string }> = {
  title: string;
  rows: T[];
  columns: ResourceColumn<T>[];
  /** Nama item untuk pesan, mis. (r) => `kamar ${r.code}` */
  itemLabel: (row: T) => string;
  createHref?: string;
  createLabel?: string;
  editHref?: (row: T) => string;
  deleteAction?: (id: string) => Promise<ActionResult>;
  /** Pesan konfirmasi hapus kustom */
  deleteMessage?: (row: T) => string;
  /** Isi untuk menampilkan tombol Export Excel; jadi awalan nama file */
  exportFileName?: string;
  emptyTitle?: string;
  /** Tombol tambahan di header (mis. filter status) */
  toolbarExtra?: React.ReactNode;
};

export function ResourceTable<T extends { id: string }>({
  title,
  rows,
  columns,
  itemLabel,
  createHref,
  createLabel = "Tambah",
  editHref,
  deleteAction,
  deleteMessage,
  exportFileName,
  emptyTitle,
  toolbarExtra,
}: ResourceTableProps<T>) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [selected, setSelected] = useState<T[]>([]);
  const [pending, startTransition] = useTransition();
  const hasActions = Boolean(editHref || deleteAction);

  async function handleDelete(row: T) {
    if (!deleteAction) return;
    const label = itemLabel(row);
    const ok = await confirm({
      header: "Konfirmasi Hapus",
      message: deleteMessage?.(row) ?? `Hapus ${label}?`,
      acceptLabel: "Hapus",
      danger: true,
    });
    if (!ok) return;

    startTransition(async () => {
      const result = await deleteAction(row.id);
      if (result.ok) {
        toast.success(`${label.charAt(0).toUpperCase()}${label.slice(1)} dihapus.`);
        setSelected((s) => s.filter((r) => r.id !== row.id));
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleExport() {
    if (!exportFileName) return;
    const data = selected.length > 0 ? selected : rows;
    downloadCsv(
      data,
      columns
        .filter((c) => c.exportable !== false)
        .map((c) => ({
          header: c.header,
          value: c.exportValue ?? ((r: T) => r[c.field] as string | number | null | undefined),
        })),
      `${exportFileName}-${new Date().toISOString().slice(0, 10)}`,
    );
  }

  return (
    <div className="app-card app-card--table">
      <AppDataTable
        value={rows}
        title={title}
        searchable
        globalFilterFields={columns.map((c) => c.field)}
        selectionMode="checkbox"
        selection={selected}
        onSelectionChange={(e) => setSelected(e.value as T[])}
        emptyTitle={emptyTitle}
        toolbar={
          <>
            {toolbarExtra}
            {createHref && (
              <Link href={createHref} className="p-button p-component no-underline">
                <i className="pi pi-plus mr-2" aria-hidden />
                {createLabel}
              </Link>
            )}
            {exportFileName && (
              <Button
                type="button"
                label={selected.length > 0 ? `Export Excel (${selected.length})` : "Export Excel"}
                severity="secondary"
                outlined
                onClick={handleExport}
              />
            )}
          </>
        }
      >
        <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
        {hasActions && (
          <Column
            header="Aksi"
            style={{ width: "6.5rem" }}
            body={(row: T) => (
              <RowActions
                onEdit={editHref ? () => router.push(editHref(row)) : undefined}
                onDelete={deleteAction ? () => handleDelete(row) : undefined}
                disabled={pending}
              />
            )}
          />
        )}
        {columns.map((c) => (
          <Column
            key={c.field}
            field={c.field}
            header={c.header}
            sortable={c.sortable}
            body={c.body}
            style={c.style}
          />
        ))}
      </AppDataTable>
    </div>
  );
}
