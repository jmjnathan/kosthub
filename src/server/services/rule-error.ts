import type { FieldErrors, FormResult } from "@/types/action";

/** Aturan bisnis dilanggar → transaksi dibatalkan, pesannya ditampilkan ke pengguna (di `field` jika diisi) */
export class RuleError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

/** Jalankan aksi untuk Server Action: RuleError menjadi FormResult gagal, error lain tetap dilempar */
export async function runRule<T>(id: string, task: () => Promise<unknown>): Promise<FormResult<T>> {
  try {
    await task();
    return { ok: true, id };
  } catch (e) {
    if (!(e instanceof RuleError)) throw e;
    return e.field
      ? { ok: false, fieldErrors: { [e.field]: e.message } as FieldErrors<T> }
      : { ok: false, error: e.message };
  }
}
