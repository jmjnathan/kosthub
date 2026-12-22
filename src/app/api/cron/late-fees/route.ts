import { revalidatePath } from "next/cache";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { applyLateFees } from "@/server/services/late-fees";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Cron harian: tandai tagihan Terlambat & hitung denda. Jadwal di vercel.json. */
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  try {
    const { markedOverdue, charged, failed } = await applyLateFees();
    if (markedOverdue > 0 || charged.length > 0) {
      revalidatePath("/admin", "layout");
      revalidatePath("/portal", "layout");
    }
    // Ada yang gagal → 500 agar terlihat di log cron; tagihan lain tetap tersimpan
    return Response.json(
      { ok: failed.length === 0, markedOverdue, charged: charged.length, failed },
      { status: failed.length === 0 ? 200 : 500 },
    );
  } catch (e) {
    console.error("[cron] late-fees gagal:", e);
    return Response.json({ ok: false, error: "Gagal menghitung denda." }, { status: 500 });
  }
}
