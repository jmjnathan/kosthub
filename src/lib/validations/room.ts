import { z } from "zod";

/** Status yang boleh diatur manual oleh admin. Terisi & Dipesan otomatis mengikuti kontrak dan reservasi. */
export const ROOM_MANUAL_STATUSES = ["AVAILABLE", "MAINTENANCE"] as const;
export type RoomManualStatus = (typeof ROOM_MANUAL_STATUSES)[number];

/** Nilai form Tambah/Ubah Kamar (angka boleh null selama form belum diisi) */
export type RoomFormValues = {
  code: string;
  name: string;
  floor: number | null;
  roomTypeId: string;
  priceOverride: number | null;
  sizeSqm: number | null;
  occupantGender: "MALE" | "FEMALE" | "MIXED";
  status: RoomManualStatus;
  description: string;
  isPublished: boolean;
  facilityIds: string[];
};

export const ROOM_FORM_DEFAULTS: RoomFormValues = {
  code: "",
  name: "",
  floor: 1,
  roomTypeId: "",
  priceOverride: null,
  sizeSqm: null,
  occupantGender: "MIXED",
  status: "AVAILABLE",
  description: "",
  isPublished: true,
  facilityIds: [],
};

/** Batas foto kamar (dicek di browser dan di server). Foto dikompres di browser sebelum diunggah. */
export const ROOM_PHOTO_LIMITS = {
  maxCount: 10,
  maxBytes: 2 * 1024 * 1024, // per foto, setelah dikompres
  accept: "image/jpeg,image/png,image/webp",
} as const;

/** Field error form kamar: semua isian + "photos" */
export type RoomFormFields = RoomFormValues & { photos: unknown };

/** Aturan yang sama dipakai di form (klien) dan di Server Action. */
export const roomSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "No. kamar wajib diisi")
    .max(20, "No. kamar maksimal 20 karakter")
    .regex(/^[A-Za-z0-9-]+$/, "Hanya huruf, angka, dan tanda hubung (-)")
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().max(60, "Nama kamar maksimal 60 karakter"),
  floor: z
    .number({ invalid_type_error: "Lantai wajib diisi", required_error: "Lantai wajib diisi" })
    .int("Lantai harus bilangan bulat")
    .min(0, "Lantai minimal 0")
    .max(100, "Lantai maksimal 100"),
  roomTypeId: z.string().min(1, "Tipe kamar wajib dipilih"),
  priceOverride: z
    .number()
    .int("Harga harus bilangan bulat")
    .min(1, "Harga harus lebih dari 0")
    .max(1_000_000_000, "Harga terlalu besar")
    .nullable(),
  sizeSqm: z.number().positive("Luas harus lebih dari 0").max(1000, "Luas maksimal 1.000 m²").nullable(),
  occupantGender: z.enum(["MALE", "FEMALE", "MIXED"], { message: "Peruntukan wajib dipilih" }),
  status: z.enum(ROOM_MANUAL_STATUSES, { message: "Status wajib dipilih" }),
  description: z.string().trim().max(2000, "Deskripsi maksimal 2.000 karakter"),
  isPublished: z.boolean(),
  facilityIds: z.array(z.string()).max(50),
});

export type RoomData = z.output<typeof roomSchema>;
