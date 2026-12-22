/** Hasil standar Server Action yang dipanggil dari Client Component. */
export type ActionResult = { ok: true } | { ok: false; error: string };

/** Error per field form: { code: "No. kamar sudah dipakai", ... } */
export type FieldErrors<T> = Partial<Record<keyof T & string, string>>;

/**
 * Hasil Server Action untuk form Tambah/Ubah.
 * `fieldErrors` tampil di bawah input masing-masing, `error` tampil di atas form.
 */
export type FormResult<T> =
  | { ok: true; id: string }
  | { ok: false; error?: string; fieldErrors?: FieldErrors<T> };
