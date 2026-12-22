import { revalidatePath } from "next/cache";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { sendContractReminders } from "@/server/services/contract-reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Cron harian: pengingat kontrak yang akan / sudah berakhir. Jadwal di vercel.json. */
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  try {
    const { sent, failed } = await sendContractReminders();
    if (sent.length > 0) {
      revalidatePath("/admin", "layout"); // ikon lonceng
      revalidatePath("/portal", "layout");
    }
    // Ada yang gagal → 500 agar terlihat di log cron; pengingat lain tetap terkirim
    return Response.json({ ok: failed.length === 0, sent: sent.length, failed }, { status: failed.length === 0 ? 200 : 500 });
  } catch (e) {
    console.error("[cron] contract-reminders gagal:", e);
    return Response.json({ ok: false, error: "Gagal mengirim pengingat." }, { status: 500 });
  }
}
