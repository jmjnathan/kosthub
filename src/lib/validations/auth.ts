import { z } from "zod";

/** Username login: huruf kecil, angka, titik, garis bawah (dipakai juga di form Penghuni) */
export const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{3,30}$/, "Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah");

/** Nomor HP Indonesia: 08…, 628…, atau +628… */
export const PHONE_ID_REGEX = /^(\+62|62|0)8\d{7,12}$/;

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Kata sandi wajib diisi"),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(3, "Nama minimal 3 karakter"),
    username: usernameField,
    email: z.string().trim().toLowerCase().email("Format email tidak valid"),
    phone: z.string().trim().regex(PHONE_ID_REGEX, "Nomor HP tidak valid (contoh: 081234567890)"),
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Konfirmasi kata sandi tidak sama",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
