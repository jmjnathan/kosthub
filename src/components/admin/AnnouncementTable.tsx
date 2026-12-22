"use client";

import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ANNOUNCEMENT_STATE } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import { deleteAnnouncementAction } from "@/server/actions/announcements";
import type { AnnouncementRow } from "@/server/queries/announcements";

const period = (r: AnnouncementRow) =>
  r.endDate === r.startDate
    ? formatDate(r.startDate)
    : r.endDate
      ? `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`
      : `Sejak ${formatDate(r.startDate)}`;

const columns: ResourceColumn<AnnouncementRow>[] = [
  {
    field: "title",
    header: "Judul",
    sortable: true,
    body: (r) => (
      <span className="font-medium">
        {r.isPinned && <i className="pi pi-thumbtack text-primary mr-2" title="Disematkan" aria-label="Disematkan" />}
        {r.title}
      </span>
    ),
  },
  { field: "content", header: "Isi", body: (r) => <span className="cell-clamp">{r.content}</span> },
  { field: "startDate", header: "Masa Tampil", sortable: true, searchable: false, body: period, exportValue: period },
  { field: "author", header: "Dibuat Oleh", sortable: true, body: (r) => r.author ?? <span className="text-400">—</span> },
  {
    field: "state",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => <StatusBadge kind="announcement" value={r.state} />,
    exportValue: (r) => ANNOUNCEMENT_STATE[r.state].label,
  },
];

const filters: ResourceFilter<AnnouncementRow>[] = [
  {
    field: "state",
    placeholder: "Semua Status",
    options: Object.entries(ANNOUNCEMENT_STATE).map(([value, meta]) => ({ value, label: meta.label })),
  },
];

export function AnnouncementTable({ rows }: { rows: AnnouncementRow[] }) {
  return (
    <ResourceTable
      title="Pengumuman"
      rows={rows}
      columns={columns}
      filters={filters}
      searchPlaceholder="Cari judul atau isi…"
      itemLabel={(r) => `pengumuman "${r.title}"`}
      createHref="/admin/pengumuman/baru"
      createLabel="Buat Pengumuman"
      editHref={(r) => `/admin/pengumuman/${r.id}/edit`}
      deleteAction={deleteAnnouncementAction}
      exportFileName="pengumuman"
      info={{
        title: "Cara kerja pengumuman",
        items: [
          "Pengumuman yang tayang tampil di Beranda Portal Penghuni (3 teratas) dan di halaman Pengumuman.",
          "Yang disematkan selalu di urutan atas. Isi tanggal akhir agar hilang sendiri.",
        ],
      }}
      emptyTitle="Belum ada pengumuman"
    />
  );
}
