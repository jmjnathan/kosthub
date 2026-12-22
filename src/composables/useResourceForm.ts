"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { z } from "zod";
import { useToast } from "@/composables/useToast";
import { firstFieldErrors } from "@/lib/validations/helpers";
import type { FieldErrors, FormResult } from "@/types/action";

type ResourceFormOptions<V, O, F> = {
  /** Nilai awal form (mode Tambah: default, mode Ubah: data tersimpan) */
  initial: V;
  /** Skema zod yang sama dengan di Server Action; dijalankan dulu di browser untuk umpan balik cepat */
  schema: z.ZodType<O, z.ZodTypeDef, unknown>;
  /** Panggil Server Action (create/update) */
  submit: (values: V) => Promise<FormResult<F>>;
  /** Pesan toast saat berhasil, dari data yang sudah divalidasi */
  successMessage: (data: O) => string;
  /** Halaman tujuan setelah berhasil, biasanya halaman daftar */
  redirectTo: string;
};

/**
 * Logika form Tambah/Ubah yang sama untuk semua menu admin:
 * state nilai + error per field, validasi zod di klien, kirim ke Server Action, toast, lalu kembali ke daftar.
 *
 * const form = useResourceForm({ initial, schema, submit: (v) => saveXxxAction(id, v), ... });
 * <InputText value={form.values.name} onChange={(e) => form.set("name", e.target.value)} />
 * <FormField error={form.errors.name}>…
 * <form onSubmit={form.handleSubmit}>…
 *
 * V = nilai form, O = hasil validasi zod, F = nama field yang bisa punya error (default sama dengan V)
 */
export function useResourceForm<V extends object, O, F extends object = V>({
  initial,
  schema,
  submit,
  successMessage,
  redirectTo,
}: ResourceFormOptions<V, O, F>) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<FieldErrors<F>>({});
  const [formError, setFormError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Setelah simpan gagal, gulir ke isian bermasalah pertama (tombol Simpan ada di bawah, errornya bisa di atas)
  const [failedAttempt, setFailedAttempt] = useState(0);
  useEffect(() => {
    if (failedAttempt === 0) return;
    const target =
      document.querySelector(".form-card .p-error") ?? document.querySelector(".form-card .p-message-error");
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [failedAttempt]);

  /** Ubah satu field; error field itu langsung dihapus */
  function set<K extends keyof V>(key: K, value: V[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  /** Set/hapus error satu field secara manual (mis. dari komponen unggah foto) */
  function setFieldError(key: keyof F & string, message: string | undefined) {
    setErrors((e) => ({ ...e, [key]: message }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(undefined);

    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstFieldErrors(parsed.error));
      setFormError("Periksa kembali isian yang ditandai.");
      setFailedAttempt((n) => n + 1);
      return;
    }

    startTransition(async () => {
      const result = await submit(values);
      if (result.ok) {
        toast.success(successMessage(parsed.data));
        router.push(redirectTo); // data daftar sudah segar: Server Action memanggil revalidatePath
        return;
      }
      setErrors(result.fieldErrors ?? {});
      setFormError(result.error ?? (result.fieldErrors ? "Periksa kembali isian yang ditandai." : undefined));
      setFailedAttempt((n) => n + 1);
    });
  }

  return { values, set, setValues, errors, setFieldError, formError, pending, handleSubmit };
}
