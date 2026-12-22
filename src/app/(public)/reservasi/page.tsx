import Link from "next/link";
import { auth } from "@/auth";
import { CancelReservationButton } from "@/components/public/CancelReservationButton";
import { AdminNotice, GuestNotice, LoginNotice } from "@/components/public/GuestNotice";
import { ReservationForm } from "@/components/public/ReservationForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate, formatRupiah } from "@/lib/utils/format";
import { durationLabel } from "@/lib/validations/reservation";
import { getMyReservations, getReservationFormData, type MyReservation } from "@/server/queries/reservations";
import { getPublicRoom } from "@/server/queries/rooms";

export const metadata = { title: "Reservasi" };

/** ?kamar=<id> → form reservasi kamar itu; tanpa parameter → daftar reservasi milik akun ini */
export default async function ReservationPage({ searchParams }: { searchParams: Promise<{ kamar?: string }> }) {
  const [{ kamar }, session] = await Promise.all([searchParams, auth()]);
  const user = session?.user;

  if (!user?.id) {
    return (
      <LoginNotice
        title="Masuk untuk melakukan reservasi"
        description="Reservasi memakai akun agar statusnya bisa Anda pantau. Pendaftarannya gratis."
        back={kamar ? `/reservasi?kamar=${encodeURIComponent(kamar)}` : "/reservasi"}
      />
    );
  }
  if (user.role === "ADMIN") {
    return (
      <AdminNotice
        description="Kelola reservasi yang masuk dari dashboard admin."
        link={{ href: "/admin/reservasi", label: "Buka Reservasi Admin" }}
      />
    );
  }

  return kamar ? <NewReservation userId={user.id} roomId={kamar} /> : <MyReservations userId={user.id} />;
}

async function NewReservation({ userId, roomId }: { userId: string; roomId: string }) {
  const [room, data] = await Promise.all([getPublicRoom(roomId), getReservationFormData(userId)]);
  const problem = !room?.available ? "Kamar ini sudah tidak tersedia. Silakan pilih kamar lain." : data.blocked;
  if (!room || problem) {
    return (
      <GuestNotice
        icon="pi pi-ban"
        title="Belum bisa memesan kamar ini"
        description={problem ?? undefined}
        links={[
          { href: "/", label: "Lihat Katalog" },
          { href: "/reservasi", label: "Reservasi Saya" },
        ]}
      />
    );
  }
  return (
    <>
      <PageHeader title="Reservasi Kamar" subtitle={`${room.title} · ${formatRupiah(room.price)} / bulan`} />
      <ReservationForm room={{ id: room.id, code: room.code }} account={data.account} terms={data.terms} />
    </>
  );
}

async function MyReservations({ userId }: { userId: string }) {
  const rows = await getMyReservations(userId);
  return (
    <>
      <PageHeader
        title="Reservasi Saya"
        actions={
          <Link href="/survey" className="p-button p-component p-button-outlined no-underline">
            <i className="pi pi-calendar mr-2" aria-hidden />
            Janji Survey
          </Link>
        }
      />
      {rows.length === 0 ? (
        <GuestNotice
          icon="pi pi-bookmark"
          title="Belum ada reservasi"
          description="Pilih kamar di katalog, lalu klik Reservasi."
          links={[{ href: "/", label: "Lihat Katalog" }]}
        />
      ) : (
        <ul className="list-none m-0 p-0 flex flex-column gap-3">
          {rows.map((r) => (
            <li key={r.id} className="app-card p-3">
              <div className="flex align-items-start justify-content-between gap-3">
                <div className="min-w-0">
                  <span className="block font-semibold text-900">{r.roomTitle}</span>
                  <span className="block text-sm text-600 mt-1">
                    {r.code} · masuk {formatDate(r.moveInDate)} · {durationLabel(r.durationMonths)}
                  </span>
                </div>
                <StatusBadge kind="reservation" value={r.status} />
              </div>
              <StatusNote r={r} />
              {(r.status === "PENDING" || r.status === "APPROVED") && (
                <div className="flex justify-content-end mt-3">
                  <CancelReservationButton id={r.id} code={r.code} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StatusNote({ r }: { r: MyReservation }) {
  const text =
    r.status === "PENDING"
      ? "Menunggu persetujuan pengelola. Kamar belum ditahan untuk Anda."
      : r.status === "APPROVED"
        ? `Kamar ditahan${r.holdUntil ? ` sampai ${formatDate(r.holdUntil, { dateStyle: "long" })}` : ""}. Hubungi pengelola untuk membuat kontrak.`
        : r.status === "CONVERTED"
          ? "Kontrak sudah dibuat. Keluar lalu masuk lagi untuk membuka Portal Penghuni."
          : r.reason;
  return text ? <p className="text-600 mt-2 mb-0 line-height-3">{text}</p> : null;
}
