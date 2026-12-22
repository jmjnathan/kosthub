"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MenuItem } from "primereact/menuitem";
import { SurveyDialog } from "@/components/admin/SurveyDialog";
import { ResourceTable, type ResourceColumn, type ResourceFilter } from "@/components/crud/ResourceTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/composables/useToast";
import { SURVEY_STATUS } from "@/constants/status";
import { formatDate } from "@/lib/utils/format";
import { slotLabel } from "@/lib/validations/survey";
import { finishSurveyAction } from "@/server/actions/surveys";
import type { SurveyRow } from "@/server/queries/surveys";

const isOpen = (s: SurveyRow) => s.status === "REQUESTED" || s.status === "CONFIRMED";

const columns: ResourceColumn<SurveyRow>[] = [
  {
    field: "slot",
    header: "Jadwal",
    sortable: true,
    searchable: false,
    body: (r) => (
      <span className="white-space-nowrap">
        <span className="block font-medium">{formatDate(r.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
        <span className="block text-sm text-500">{r.time.replace(":", ".")} WIB</span>
      </span>
    ),
    exportValue: (r) => slotLabel(r.date, r.time),
  },
  {
    field: "fullName",
    header: "Tamu",
    sortable: true,
    body: (r) => (
      <>
        <span className="block">{r.fullName}</span>
        <span className="block text-sm text-500">{r.phone}</span>
      </>
    ),
  },
  { field: "phone", header: "No. HP", hidden: true },
  { field: "email", header: "Email", hidden: true },
  { field: "roomCode", header: "Kamar", sortable: true, body: (r) => r.roomCode ?? <span className="text-500">Lihat-lihat</span> },
  { field: "notes", header: "Catatan Tamu", body: (r) => (r.notes ? <span className="cell-clamp" title={r.notes}>{r.notes}</span> : <span className="text-400">—</span>) },
  { field: "adminNote", header: "Pesan Pengelola", hidden: true },
  {
    field: "status",
    header: "Status",
    sortable: true,
    searchable: false,
    body: (r) => (
      <>
        <StatusBadge kind="survey" value={r.status} />
        {isOpen(r) && r.isPast && <span className="block text-sm text-500 mt-1">Isi hasil kunjungan</span>}
      </>
    ),
    exportValue: (r) => SURVEY_STATUS[r.status].label,
  },
];

const filters: ResourceFilter<SurveyRow>[] = [
  {
    field: "status",
    placeholder: "Semua Status",
    options: Object.entries(SURVEY_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  },
];

export function SurveyTable({ rows, booked }: { rows: SurveyRow[]; booked: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<{ kind: "schedule" | "decline"; survey: SurveyRow } | null>(null);

  async function finish(survey: SurveyRow, attended: boolean) {
    const result = await finishSurveyAction(survey.id, attended);
    if (result.ok) toast.success(`Survey ${survey.fullName} ditandai ${attended ? "selesai" : "tidak hadir"}.`);
    else toast.error(result.error);
    router.refresh();
  }

  function rowActions(r: SurveyRow): MenuItem[] {
    if (!isOpen(r)) return [];
    return [
      ...(r.isPast
        ? [
            { label: "Tandai Selesai", icon: "pi pi-check-circle", command: () => void finish(r, true) },
            { label: "Tidak Hadir", icon: "pi pi-user-minus", command: () => void finish(r, false) },
          ]
        : []),
      {
        label: r.status === "REQUESTED" && !r.isPast ? "Konfirmasi" : "Ubah Jadwal",
        icon: r.status === "REQUESTED" && !r.isPast ? "pi pi-check-circle" : "pi pi-calendar",
        command: () => setDialog({ kind: "schedule", survey: r }),
      },
      { label: "Batalkan", icon: "pi pi-times-circle", command: () => setDialog({ kind: "decline", survey: r }) },
    ];
  }

  return (
    <>
      <ResourceTable
        title="Janji Survey"
        rows={rows}
        columns={columns}
        filters={filters}
        searchPlaceholder="Cari nama, HP, kamar…"
        itemLabel={(r) => `janji survey ${r.fullName}`}
        rowActions={rowActions}
        exportFileName="janji-survey"
        info={{
          title: "Cara kerja janji survey",
          items: [
            "Konfirmasi janji yang diajukan; jadwalnya bisa sekalian digeser. Satu jam hanya untuk satu kunjungan.",
            "Setelah waktunya tiba, tandai Selesai atau Tidak Hadir.",
          ],
        }}
        emptyTitle="Belum ada janji survey"
      />
      {dialog && <SurveyDialog key={`${dialog.kind}-${dialog.survey.id}`} {...dialog} booked={booked} onClose={() => setDialog(null)} />}
    </>
  );
}
