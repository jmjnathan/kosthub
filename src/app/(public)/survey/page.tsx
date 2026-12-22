import Link from "next/link";
import { auth } from "@/auth";
import { CancelSurveyButton } from "@/components/public/CancelSurveyButton";
import { AdminNotice, GuestNotice, LoginNotice } from "@/components/public/GuestNotice";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { slotLabel } from "@/lib/validations/survey";
import { getMySurveys, isOpenSurvey, type SurveyRow } from "@/server/queries/surveys";

export const metadata = { title: "Janji Survey" };

export default async function SurveyPage() {
  const user = (await auth())?.user;
  if (!user?.id) {
    return (
      <LoginNotice
        title="Masuk untuk membuat janji survey"
        description="Janji memakai akun agar jadwalnya bisa Anda pantau. Pendaftarannya gratis."
        back="/survey"
      />
    );
  }
  if (user.role === "ADMIN") {
    return (
      <AdminNotice description="Kelola janji survey dari dashboard admin." link={{ href: "/admin/survey", label: "Buka Janji Survey Admin" }} />
    );
  }

  const rows = await getMySurveys(user.id);
  const hasUpcoming = rows.some((s) => isOpenSurvey(s) && !s.isPast);

  if (rows.length === 0) {
    return (
      <>
        <PageHeader title="Janji Survey" />
        <GuestNotice
          icon="pi pi-calendar"
          title="Belum ada janji survey"
          description="Pilih tanggal dan jam untuk melihat kamar langsung di lokasi."
          links={[
            { href: "/survey/baru", label: "Buat Janji" },
            { href: "/", label: "Lihat Katalog" },
          ]}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Janji Survey"
        actions={
          !hasUpcoming && (
            <Link href="/survey/baru" className="p-button p-component no-underline">
              <i className="pi pi-plus mr-2" aria-hidden />
              Buat Janji
            </Link>
          )
        }
      />
      <ul className="list-none m-0 p-0 flex flex-column gap-3">
        {rows.map((s) => {
          const when = slotLabel(s.date, s.time);
          const note = statusNote(s);
          return (
            <li key={s.id} className="app-card p-3">
              <div className="flex align-items-start justify-content-between gap-3">
                <div className="min-w-0">
                  <span className="block font-semibold text-900">{when}</span>
                  <span className="block text-sm text-600 mt-1">{s.roomCode ? `Kamar ${s.roomCode}` : "Lihat-lihat kamar"}</span>
                </div>
                <StatusBadge kind="survey" value={s.status} />
              </div>
              {note && <p className="text-600 mt-2 mb-0 line-height-3">{note}</p>}
              {s.adminNote && (
                <p className="mt-2 mb-0 line-height-3 white-space-pre-line ticket-text">
                  <span className="text-500">{s.status === "CANCELLED" ? "Alasan: " : "Pesan pengelola: "}</span>
                  {s.adminNote}
                </p>
              )}
              {isOpenSurvey(s) && !s.isPast && (
                <div className="flex justify-content-end mt-3">
                  <CancelSurveyButton id={s.id} label={when} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function statusNote(s: SurveyRow): string | null {
  if (s.status === "REQUESTED") {
    return s.isPast ? "Waktunya lewat sebelum dikonfirmasi. Silakan buat janji baru." : "Menunggu konfirmasi pengelola.";
  }
  if (s.status === "CONFIRMED" && !s.isPast) return "Jadwal sudah pasti. Silakan datang sesuai waktunya.";
  return null;
}
