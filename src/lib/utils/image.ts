/**
 * Perkecil foto di browser sebelum diunggah: sisi terpanjang maks. `maxSide` px, format WebP.
 * Foto HP 4–8 MB biasanya jadi ±200–400 KB → upload cepat & hemat storage.
 *
 * Hasil:
 *  - File baru (WebP) jika berhasil diperkecil
 *  - file asli jika sudah kecil, hasil kompresi justru lebih besar, atau browser tidak mendukung
 *  - null jika file tidak bisa dibaca sebagai gambar (rusak / bukan gambar)
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.82): Promise<File | null> {
  if (typeof createImageBitmap !== "function") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }

  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 500 * 1024) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.size >= file.size) return file;

    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type });
  } catch {
    return file;
  } finally {
    bitmap.close();
  }
}
