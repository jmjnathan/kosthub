import { revalidatePath } from "next/cache";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { expireReservations } from "@/server/services/reservations";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Cron harian: tutup reservasi yang lewat batas waktu & lepas kamarnya. Jadwal di vercel.json. */
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  try {
    const { expired, failed } = await expireReservations();
    if (expired.length > 0) revalidatePath("/", "layout"); // katalog, admin, portal
    return Response.json({ ok: failed.length === 0, expired: expired.length, failed }, { status: failed.length === 0 ? 200 : 500 });
  } catch (e) {
    console.error("[cron] expire-reservations gagal:", e);
    return Response.json({ ok: false, error: "Gagal memproses reservasi." }, { status: 500 });
  }
}
