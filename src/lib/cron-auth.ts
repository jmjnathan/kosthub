import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/**
 * Cek header `Authorization: Bearer <CRON_SECRET>` pada endpoint /api/cron/*.
 * Mengembalikan Response penolakan, atau null jika boleh lanjut. Tanpa CRON_SECRET, semua ditolak.
 */
export function rejectUnlessCron(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[cron] CRON_SECRET belum diisi, permintaan ditolak.");
    return Response.json({ ok: false, error: "Cron belum dikonfigurasi." }, { status: 503 });
  }
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(sha256(given), sha256(`Bearer ${secret}`))) {
    return Response.json({ ok: false, error: "Tidak diizinkan." }, { status: 401 });
  }
  return null;
}
