"use client";

import { useState } from "react";
import { DataTable, type DataTableProps, type DataTableValueArray } from "primereact/datatable";
import { EmptyState } from "./EmptyState";
import { SearchInput } from "./SearchInput";

type AppDataTableProps<T extends DataTableValueArray> = DataTableProps<T> & {
  title?: string;
  /** Tampilkan kotak pencarian global (filter di sisi klien) */
  searchable?: boolean;
  /** Tombol tambahan di header tabel, mis. Export / Tambah */
  toolbar?: React.ReactNode;
  emptyTitle?: string;
};

/**
 * DataTable admin dengan default seragam: paginasi, striped, empty state, pencarian.
 * <AppDataTable value={rooms} title="Daftar Kamar" searchable>
 *   <Column field="code" header="Kode" sortable />
 * </AppDataTable>
 */
export function AppDataTable<T extends DataTableValueArray>({
  title,
  searchable = false,
  toolbar,
  emptyTitle,
  children,
  ...props
}: AppDataTableProps<T>) {
  const [search, setSearch] = useState("");
  const showHeader = title || searchable || toolbar;

  const header = showHeader ? (
    <div className="flex flex-column md:flex-row md:align-items-center md:justify-content-between gap-2">
      {title && <span className="text-lg font-semibold text-900">{title}</span>}
      <div className="flex gap-2 flex-wrap md:ml-auto">
        {searchable && <SearchInput onSearch={setSearch} />}
        {toolbar}
      </div>
    </div>
  ) : undefined;

  return (
    <DataTable<T>
      paginator
      rows={10}
      rowsPerPageOptions={[10, 25, 50]}
      stripedRows
      removableSort
      dataKey="id"
      header={header}
      globalFilter={searchable ? search : undefined}
      emptyMessage={<EmptyState title={emptyTitle} />}
      currentPageReportTemplate="{first}–{last} dari {totalRecords}"
      paginatorTemplate="RowsPerPageDropdown FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink"
      {...props}
    >
      {children}
    </DataTable>
  );
}
