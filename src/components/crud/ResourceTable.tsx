"use client";

/**
 * TEMPLATE HALAMAN DAFTAR ADMIN (acuan: Manajemen Kamar)
 * ------------------------------------------------------
 * Struktur halaman yang dihasilkan:
 *
 *   [breadcrumb]                                  ← otomatis dari AppShell
 *   Judul (tebal)                  [maks. 3 tombol: Export, Tambah, ...]
 *   Card (sudut 12px), isinya berurutan:
 *     - filter sama lebar (col-3): [Cari…] [Dropdown] [Dropdown]
 *     - di bawah filter: kotak info (kiri) + tombol Reset (pojok kanan)
 *     - tabel: [centang] [⋮ aksi] [kolom data...] + paginasi
 *
 * Aksi per baris (Ubah, Hapus, dst.) ada di tombol ⋮ yang membuka menu kecil saat di-hover,
 * bukan tombol berjajar.
 *
 * Untuk membuat menu baru (mis. Master Data → Tipe Kamar), cukup 4 file:
 *
 *   1. src/server/queries/<resource>.ts   → fungsi getXxxRows(): ambil data + ubah ke tipe baris (DTO)
 *   2. src/server/actions/<resource>.ts   → deleteXxxAction(id): requireRole("ADMIN") + logActivity
 *   3. src/components/admin/XxxTable.tsx  → definisi kolom & filter + <ResourceTable ... />
 *   4. src/app/admin/<menu>/page.tsx      → `const rows = await getXxxRows(); return <XxxTable rows={rows} />`
 *
 * Contoh lengkap: RoomTable.tsx, rooms.ts (queries & actions), app/admin/kamar/page.tsx.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "primereact/button";
import { Column } from "primereact/column";
import { Dropdown } from "primereact/dropdown";
import type { MenuItem } from "primereact/menuitem";
import { AppDataTable } from "@/components/ui/AppDataTable";
import { InfoNote } from "@/components/ui/InfoNote";
import { PageHeader } from "@/components/ui/PageHeader";
import { RowActionMenu } from "@/components/ui/RowActionMenu";
import { SearchInput } from "@/components/ui/SearchInput";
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
  /** false = kolom tidak ikut dicari lewat kotak Cari */
  searchable?: boolean;
  /** true = tidak tampil di tabel, tapi tetap ikut dicari & di-export (mis. email yang sudah tampil di kolom lain) */
  hidden?: boolean;
  style?: React.CSSProperties;
};

/** Dropdown filter di atas tabel; baris lolos jika nilai field-nya sama dengan pilihan */
export type ResourceFilter<T> = {
  field: Extract<keyof T, string>;
  /** Teks saat belum dipilih, mis. "Semua Status" */
  placeholder: string;
  /** Pilihan; jika kosong diambil otomatis dari nilai unik di data */
  options?: { label: string; value: string }[];
};

/** Lebar setiap filter (PrimeFlex): seragam col-3 di laptop */
const FILTER_COL = "col-12 md:col-6 lg:col-3";

type ResourceTableProps<T extends { id: string }> = {
  title: string;
  subtitle?: string;
  rows: T[];
  columns: ResourceColumn<T>[];
  filters?: ResourceFilter<T>[];
  searchPlaceholder?: string;
  /** Nama item untuk pesan, mis. (r) => `kamar ${r.code}` */
  itemLabel: (row: T) => string;
  createHref?: string;
  createLabel?: string;
  editHref?: (row: T) => string;
  /** false = baris ini tidak menampilkan Ubah (mis. kontrak yang sudah selesai) */
  canEdit?: (row: T) => boolean;
  deleteAction?: (id: string) => Promise<ActionResult>;
  /** false = baris ini tidak menampilkan Hapus (server tetap wajib memeriksa) */
  canDelete?: (row: T) => boolean;
  /** Pesan konfirmasi hapus kustom */
  deleteMessage?: (row: T) => string;
  /** Aksi tambahan di menu ⋮ (tampil sebelum Ubah/Hapus) */
  rowActions?: (row: T) => MenuItem[];
  /** Isi untuk menampilkan tombol Export Excel; jadi awalan nama file */
  exportFileName?: string;
  /** Satu tombol tambahan di samping judul (total tombol header maks. 3) */
  headerAction?: React.ReactNode;
  /** Kotak info di bawah filter; default menjelaskan cara kerja filter. false = sembunyikan */
  info?: { title: string; items?: string[] } | false;
  emptyTitle?: string;
};

export function ResourceTable<T extends { id: string }>({
  title,
  subtitle,
  rows,
  columns,
  filters = [],
  searchPlaceholder = "Cari…",
  itemLabel,
  createHref,
  createLabel = "Tambah",
  editHref,
  canEdit,
  deleteAction,
  canDelete,
  deleteMessage,
  rowActions,
  exportFileName,
  headerAction,
  info,
  emptyTitle,
}: ResourceTableProps<T>) {
  const infoNote =
    info === false
      ? null
      : (info ?? {
          title: "Tips memakai tabel",
          items: [
            "Hasil langsung menyesuaikan saat kata kunci atau filter diubah, tanpa perlu klik cari.",
            ...(exportFileName ? ["Centang beberapa baris untuk meng-export data terpilih saja."] : []),
          ],
        });

  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [selected, setSelected] = useState<T[]>([]);
  const [search, setSearch] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string | null>>({});
  const [searchKey, setSearchKey] = useState(0); // ganti key = kosongkan kotak Cari
  const [pending, startTransition] = useTransition();

  // ---------- Filter (di sisi klien) ----------
  const filterOptions = useMemo(
    () =>
      filters.map(
        (f) =>
          f.options ??
          Array.from(new Set(rows.map((r) => r[f.field]).filter((v) => v != null && v !== "")))
            .map(String)
            .sort((a, b) => a.localeCompare(b, "id"))
            .map((v) => ({ label: v, value: v })),
      ),
    [filters, rows],
  );

  const visibleRows = useMemo(() => {
    const q = search.toLowerCase();
    const searchFields = columns.filter((c) => c.searchable !== false).map((c) => c.field);
    return rows.filter(
      (r) =>
        filters.every((f) => {
          const v = filterValues[f.field];
          return v == null || String(r[f.field]) === v;
        }) && (!q || searchFields.some((field) => String(r[field] ?? "").toLowerCase().includes(q))),
    );
  }, [rows, columns, filters, filterValues, search]);

  const isFiltered = Boolean(search) || Object.values(filterValues).some((v) => v != null);

  function resetFilters() {
    setFilterValues({});
    setSearch("");
    setSearchKey((k) => k + 1);
  }

  // ---------- Aksi ----------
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

  function menuItems(row: T): MenuItem[] {
    const items: MenuItem[] = [...(rowActions?.(row) ?? [])];
    if (editHref && (canEdit?.(row) ?? true)) {
      items.push({ label: "Ubah", icon: "pi pi-pencil", command: () => router.push(editHref(row)) });
    }
    if (deleteAction && (canDelete?.(row) ?? true)) {
      if (items.length > 0) items.push({ separator: true });
      items.push({ label: "Hapus", icon: "pi pi-trash", className: "is-danger", command: () => handleDelete(row) });
    }
    return items;
  }
  const hasRowActions = Boolean(editHref || deleteAction || rowActions);

  function handleExport() {
    if (!exportFileName) return;
    const data = selected.length > 0 ? selected : visibleRows;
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
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={[
          headerAction,
          exportFileName && (
            <Button
              key="export"
              type="button"
              icon="pi pi-download"
              label={selected.length > 0 ? `Export Excel (${selected.length})` : "Export Excel"}
              severity="secondary"
              outlined
              onClick={handleExport}
            />
          ),
          createHref && (
            <Link key="create" href={createHref} className="p-button p-component no-underline">
              <i className="pi pi-plus mr-2" aria-hidden />
              {createLabel}
            </Link>
          ),
        ].filter(Boolean)}
      />

      <div className="app-card app-card--table">
        {/* Semua filter sama lebar: 4 per baris di laptop (col-3), 2 di tablet, 1 di mobile */}
        <div className="table-filters">
          <div className="grid">
            <div className={FILTER_COL}>
              <SearchInput
                key={searchKey}
                onSearch={setSearch}
                placeholder={searchPlaceholder}
                className="w-full"
              />
            </div>
            {filters.map((f, i) => (
              <div key={f.field} className={FILTER_COL}>
                <Dropdown
                  value={filterValues[f.field] ?? null}
                  options={filterOptions[i]}
                  onChange={(e) => setFilterValues((v) => ({ ...v, [f.field]: e.value ?? null }))}
                  placeholder={f.placeholder}
                  aria-label={f.placeholder}
                  showClear
                  className="w-full"
                />
              </div>
            ))}
          </div>

          {/* Bawah filter: kotak info di kiri, tombol Reset di pojok kanan */}
          <div className="table-filters__footer">
            {infoNote ? <InfoNote title={infoNote.title} items={infoNote.items} className="table-filters__note" /> : <span />}
            <div className="table-filters__actions">
              {selected.length > 0 && <span className="table-filters__info">{selected.length} dipilih</span>}
              {isFiltered && (
                <Button
                  type="button"
                  label="Reset"
                  icon="pi pi-filter-slash"
                  severity="secondary"
                  outlined
                  onClick={resetFilters}
                />
              )}
            </div>
          </div>
        </div>

        <AppDataTable
          value={visibleRows}
          selectionMode="checkbox"
          selection={selected}
          onSelectionChange={(e) => setSelected(e.value as T[])}
          emptyTitle={isFiltered ? "Data tidak ditemukan" : emptyTitle}
        >
          <Column selectionMode="multiple" headerStyle={{ width: "3rem" }} />
          {hasRowActions && (
            <Column
              header="Aksi"
              headerClassName="text-center"
              bodyClassName="text-center"
              style={{ width: "4.5rem" }}
              body={(row: T) => (
                <RowActionMenu items={menuItems(row)} label={`Aksi untuk ${itemLabel(row)}`} disabled={pending} />
              )}
            />
          )}
          {columns.filter((c) => !c.hidden).map((c) => (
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
    </>
  );
}
