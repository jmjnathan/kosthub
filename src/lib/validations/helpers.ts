import { z } from "zod";

/** Ambil pesan error pertama per field dari hasil zod: { code: "No. kamar wajib diisi", ... } */
export function firstFieldErrors<K extends string>(error: z.ZodError): Partial<Record<K, string>> {
  const out: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out as Partial<Record<K, string>>;
}

// ----------------------------------------------------------------------------
//  Field yang sering dipakai di form master data
// ----------------------------------------------------------------------------

const fmt = (n: number) => n.toLocaleString("id-ID");

/** Nama/label: spasi dirapikan, huruf pertama kapital ("kulkas  mini" → "Kulkas mini") */
export const nameField = (label: string, max: number) =>
  z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(1, `${label} wajib diisi`)
        .min(2, `${label} minimal 2 karakter`)
        .max(max, `${label} maksimal ${fmt(max)} karakter`),
    )
    .transform((v) => v.charAt(0).toUpperCase() + v.slice(1));

/** Teks wajib diisi */
export const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} wajib diisi`).max(max, `${label} maksimal ${fmt(max)} karakter`);

/** Teks opsional (boleh kosong) */
export const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} maksimal ${fmt(max)} karakter`);

/** Urutan tampil; kosong = taruh paling akhir */
export const sortOrderField = z
  .number()
  .int("Urutan harus bilangan bulat")
  .min(0, "Urutan minimal 0")
  .max(9999, "Urutan maksimal 9.999")
  .nullable();

/** Nama ikon PrimeIcons, mis. "pi pi-wifi"; kosong = ikon bawaan */
export const iconField = z
  .string()
  .regex(/^pi pi-[a-z0-9-]+$/, "Ikon tidak valid")
  .nullable();
