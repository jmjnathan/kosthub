import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { IMAGE_CONTENT_TYPES, LOCAL_UPLOAD_DIR, localPathOf, type ImageExt } from "@/lib/storage";

/** Folder berisi file pribadi (bukti bayar, foto komplain, struk): hanya admin & penghuni pemiliknya yang boleh membuka */
const PRIVATE_FOLDERS = ["payments/", "complaints/", "receipts/"];

async function canOpenPrivate(key: string): Promise<boolean> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return false;
  if (user.role === "ADMIN") return true;
  const [payment, complaint] = await Promise.all([
    prisma.payment.findFirst({ where: { proofStorageKey: key, payerId: user.id }, select: { id: true } }),
    prisma.complaintPhoto.findFirst({ where: { storageKey: key, complaint: { reporterId: user.id } }, select: { id: true } }),
  ]);
  return Boolean(payment ?? complaint);
}

/**
 * Menyajikan file upload driver lokal: /uploads/rooms/<uuid>.webp → <project>/uploads/rooms/<uuid>.webp
 * Foto kamar publik (tampil di katalog Guest). Nama file acak + konten sudah dicek saat upload.
 * Bukti bayar (payments/) & foto komplain (complaints/) hanya untuk admin & penghuni pemiliknya, dan tidak di-cache publik.
 * Struk pengeluaran (receipts/) hanya untuk admin.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const file = localPathOf(parts.join("/"));
  const type = IMAGE_CONTENT_TYPES[path.extname(file ?? "").slice(1).toLowerCase() as ImageExt];
  if (!file || !type) return new Response("Not found", { status: 404 });
  // Key dari path yang sudah dirapikan, agar "rooms/../payments/x.webp" tetap dikenali sebagai payments/
  const key = path.relative(LOCAL_UPLOAD_DIR, file).split(path.sep).join("/");

  // Huruf kecil: di Windows "PAYMENTS/x.webp" menunjuk file yang sama
  const isPrivate = PRIVATE_FOLDERS.some((folder) => key.toLowerCase().startsWith(folder));
  // 404 (bukan 403) agar keberadaan file tidak bocor
  if (isPrivate && !(await canOpenPrivate(key))) return new Response("Not found", { status: 404 });

  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        // Nama file unik, isinya tidak pernah berubah
        "Cache-Control": isPrivate ? "private, max-age=3600" : "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
