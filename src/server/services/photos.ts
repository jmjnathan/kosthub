import { deleteFile, detectImageType, saveFile, type StoredFile } from "@/lib/storage";

/**
 * Foto dikirim dari form sebagai FormData:
 *   plan  = JSON urutan akhir foto, mis. [{"id":"<foto lama>"},{"file":0},{"file":1}]
 *   files = file baru, urut sesuai indeks "file" di plan
 * Foto pertama di plan = sampul. Foto lama yang tidak ada di plan = dihapus.
 */
export type PhotoPlanItem = { id: string } | { file: number };
export type ParsedPhotos = { plan: PhotoPlanItem[]; files: File[] };

const INVALID = { error: "Data foto tidak valid. Muat ulang halaman lalu coba lagi." };

export function parsePhotoForm(
  form: FormData,
  limits: { maxCount: number; maxBytes: number },
): ParsedPhotos | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("plan") ?? "[]"));
  } catch {
    return INVALID;
  }
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!Array.isArray(raw)) return INVALID;
  if (raw.length > limits.maxCount) return { error: `Maksimal ${limits.maxCount} foto.` };

  const used = new Set<number>();
  const plan: PhotoPlanItem[] = [];
  for (const item of raw) {
    if (typeof item?.id === "string") {
      plan.push({ id: item.id });
    } else if (Number.isInteger(item?.file) && item.file >= 0 && item.file < files.length && !used.has(item.file)) {
      used.add(item.file);
      plan.push({ file: item.file });
    } else {
      return INVALID;
    }
  }
  if (used.size !== files.length) return INVALID;

  const tooBig = files.find((f) => f.size > limits.maxBytes);
  if (tooBig) return { error: `Foto "${tooBig.name}" terlalu besar (maks. ${limits.maxBytes / 1024 / 1024} MB).` };
  return { plan, files };
}

/**
 * Simpan file baru ke storage setelah dipastikan benar-benar gambar.
 * Jika ada yang gagal, file yang sudah terlanjur tersimpan dihapus lagi.
 */
export async function storePhotos(files: File[], folder: string): Promise<StoredFile[] | { error: string }> {
  const stored: StoredFile[] = [];
  try {
    for (const file of files) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = detectImageType(bytes);
      if (!ext) {
        await removeFiles(stored.map((s) => s.key));
        return { error: `"${file.name}" bukan gambar JPG, PNG, atau WebP.` };
      }
      stored.push(await saveFile(folder, bytes, ext));
    }
    return stored;
  } catch (e) {
    await removeFiles(stored.map((s) => s.key));
    throw e;
  }
}

/** Hapus file dari storage (best effort, error diabaikan) */
export async function removeFiles(keys: (string | null | undefined)[]) {
  await Promise.all(keys.filter((k): k is string => !!k).map((k) => deleteFile(k).catch(() => undefined)));
}
