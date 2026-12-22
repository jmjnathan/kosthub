import { revalidatePath } from "next/cache";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { issueDueRentInvoices } from "@/server/services/auto-invoices";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Cron harian: terbitkan tagihan sewa H-3 sebelum jatuh tempo. Jadwal di vercel.json. */
export async function GET(request: Request) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  try {
    const created = await issueDueRentInvoices();
    if (created.length > 0) {
      revalidatePath("/admin", "layout");
      revalidatePath("/portal", "layout");
    }
    return Response.json({ ok: true, created: created.length, invoiceNumbers: created.map((c) => c.invoiceNumber) });
  } catch (e) {
    console.error("[cron] generate-invoices gagal:", e);
    return Response.json({ ok: false, error: "Gagal menerbitkan tagihan." }, { status: 500 });
  }
}
