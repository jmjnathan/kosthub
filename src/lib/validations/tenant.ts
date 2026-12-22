import { z } from "zod";
import { PHONE_ID_REGEX, usernameField } from "@/lib/validations/auth";
import { optionalText } from "@/lib/validations/helpers";
import { isValidIsoDate, todayIso } from "@/lib/utils/date";

/** Nilai form Tambah/Ubah Penghuni. Tanggal dikirim sebagai "YYYY-MM-DD" (kosong = tidak diisi). */
export type TenantFormValues = {
  // Akun
  name: string;
  phone: string;
  email: string;
  username: string;
  /** Mode Ubah: kosong = kata sandi tidak diganti */
  password: string;
  isActive: boolean;
  // Identitas
  nik: string;
  gender: "MALE" | "FEMALE" | null;
  birthPlace: string;
  birthDate: string;
  occupation: string;
  institution: string;
  originAddress: string;
  vehiclePlate: string;
  // Kontak darurat
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  notes: string;
};

export const TENANT_FORM_DEFAULTS: TenantFormValues = {
  name: "",
  phone: "",
  email: "",
  username: "",
  password: "",
  isActive: true,
  nik: "",
  gender: null,
  birthPlace: "",
  birthDate: "",
  occupation: "",
  institution: "",
  originAddress: "",
  vehiclePlate: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  emergencyContactRelation: "",
  notes: "",
};

export const PASSWORD_MIN = 8;

/** Spasi dan tanda hubung di nomor telepon dibuang: "0812-3456 7890" → "081234567890" */
const stripPhone = (v: string) => v.replace(/[\s-]/g, "");

const baseSchema = z.object({
  name: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(1, "Nama wajib diisi").min(3, "Nama minimal 3 karakter").max(80, "Nama maksimal 80 karakter")),
  phone: z
    .string()
    .transform(stripPhone)
    .pipe(
      z.string().min(1, "No. HP wajib diisi").regex(PHONE_ID_REGEX, "No. HP tidak valid (contoh: 081234567890)"),
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email wajib diisi")
    .email("Format email tidak valid")
    .max(120, "Email maksimal 120 karakter"),
  username: usernameField,
  isActive: z.boolean(),
  nik: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^(\d{16})?$/, "NIK harus 16 digit angka")),
  gender: z.enum(["MALE", "FEMALE"]).nullable(),
  birthPlace: optionalText("Tempat lahir", 60),
  birthDate: z
    .string()
    .refine((v) => v === "" || isValidIsoDate(v), "Tanggal lahir tidak valid")
    .refine((v) => v === "" || v < todayIso(), "Tanggal lahir harus sebelum hari ini"),
  occupation: optionalText("Pekerjaan", 60),
  institution: optionalText("Kampus / kantor", 100),
  originAddress: optionalText("Alamat asal", 300),
  vehiclePlate: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, " ").toUpperCase())
    .pipe(z.string().max(15, "No. kendaraan maksimal 15 karakter")),
  emergencyContactName: optionalText("Nama kontak darurat", 80),
  emergencyContactPhone: z
    .string()
    .transform(stripPhone)
    .pipe(z.string().regex(/^(\+?\d{8,15})?$/, "No. telepon tidak valid (8–15 digit angka)")),
  emergencyContactRelation: optionalText("Hubungan", 40),
  notes: optionalText("Catatan", 1000),
});

/** Tambah penghuni: kata sandi awal wajib */
export const tenantCreateSchema = baseSchema.extend({
  password: z
    .string()
    .min(1, "Kata sandi awal wajib diisi")
    .min(PASSWORD_MIN, `Kata sandi minimal ${PASSWORD_MIN} karakter`)
    .max(72, "Kata sandi maksimal 72 karakter"),
});

/** Ubah penghuni: kata sandi boleh kosong (tidak diganti) */
export const tenantUpdateSchema = baseSchema.extend({
  password: z
    .string()
    .refine((v) => v === "" || v.length >= PASSWORD_MIN, `Kata sandi minimal ${PASSWORD_MIN} karakter`)
    .refine((v) => v.length <= 72, "Kata sandi maksimal 72 karakter"),
});

export type TenantData = z.output<typeof tenantCreateSchema>;
