import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Penyimpanan file upload (foto kamar, nanti juga KTP / bukti bayar).
 *
 * Driver saat ini: LOKAL — file disimpan di folder `uploads/` (di luar /public, tidak di-commit)
 * dan disajikan oleh `src/app/uploads/[...path]/route.ts` di URL `/uploads/<key>`.
 * Cocok untuk development & server sendiri (VPS). Di Vercel disk tidak permanen, jadi untuk
 * produksi di sana ganti isi saveFile/deleteFile ke Cloudinary atau Supabase Storage
 * (env-nya sudah disiapkan di .env.example); pemanggilnya tidak perlu diubah.
 */

export const LOCAL_UPLOAD_DIR = path.join(process.cwd(), "uploads");
const PUBLIC_PREFIX = "/uploads";

export type StoredFile = { key: string; url: string };
export type ImageExt = "jpg" | "png" | "webp";

export const IMAGE_CONTENT_TYPES: Record<ImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** Kenali gambar dari isi file (bukan dari nama/tipe kiriman browser yang bisa dipalsukan) */
export function detectImageType(bytes: Uint8Array): ImageExt | null {
  const at = (i: number, ...sig: number[]) => sig.every((b, j) => bytes[i + j] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return "jpg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "webp"; // "RIFF....WEBP"
  return null;
}

/** Path absolut untuk sebuah key, atau null jika key mencoba keluar dari folder upload */
export function localPathOf(key: string): string | null {
  const target = path.resolve(LOCAL_UPLOAD_DIR, key);
  return target.startsWith(LOCAL_UPLOAD_DIR + path.sep) ? target : null;
}

export async function saveFile(folder: string, data: Uint8Array, ext: ImageExt): Promise<StoredFile> {
  const key = `${folder}/${randomUUID()}.${ext}`;
  const target = localPathOf(key);
  if (!target) throw new Error(`Folder upload tidak valid: ${folder}`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
  return { key, url: `${PUBLIC_PREFIX}/${key}` };
}

/** Hapus file; diam saja jika file sudah tidak ada */
export async function deleteFile(key: string): Promise<void> {
  const target = localPathOf(key);
  if (target) await unlink(target).catch(() => undefined);
}
