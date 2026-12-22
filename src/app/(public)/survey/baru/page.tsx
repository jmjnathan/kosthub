import { auth } from "@/auth";
import { AdminNotice, GuestNotice, LoginNotice } from "@/components/public/GuestNotice";
import { SurveyForm } from "@/components/public/SurveyForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSurveyFormData } from "@/server/queries/surveys";

export const metadata = { title: "Buat Janji Survey" };

/** ?kamar=<id> → kamar itu langsung terpilih */
export default async function NewSurveyPage({ searchParams }: { searchParams: Promise<{ kamar?: string }> }) {
  const [{ kamar }, session] = await Promise.all([searchParams, auth()]);
  const user = session?.user;

  if (!user?.id) {
    return (
      <LoginNotice
        title="Masuk untuk membuat janji survey"
        description="Janji memakai akun agar jadwalnya bisa Anda pantau. Pendaftarannya gratis."
        back={kamar ? `/survey/baru?kamar=${encodeURIComponent(kamar)}` : "/survey/baru"}
      />
    );
  }
  if (user.role === "ADMIN") {
    return (
      <AdminNotice description="Kelola janji survey dari dashboard admin." link={{ href: "/admin/survey", label: "Buka Janji Survey Admin" }} />
    );
  }

  const { account, rooms, booked, hasUpcoming } = await getSurveyFormData(user.id);
  if (hasUpcoming) {
    return (
      <GuestNotice
        icon="pi pi-calendar"
        title="Anda sudah punya janji survey"
        description="Batalkan dulu janji itu jika ingin mengganti jadwal atau kamar."
        links={[{ href: "/survey", label: "Lihat Janji Saya" }]}
      />
    );
  }
  return (
    <>
      <PageHeader title="Buat Janji Survey" subtitle="Lihat kamar langsung di lokasi, ditemani pengelola." />
      <SurveyForm roomId={rooms.some((r) => r.value === kamar) ? kamar! : ""} account={account} rooms={rooms} booked={booked} />
    </>
  );
}
