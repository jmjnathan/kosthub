import { z } from "zod";
import { nameField, optionalText, sortOrderField } from "@/lib/validations/helpers";

/** Nilai form Tambah/Ubah Tipe Kamar (angka boleh null selama belum diisi) */
export type RoomTypeFormValues = {
  name: string;
  description: string;
  basePrice: number | null;
  sizeSqm: number | null;
  capacity: number | null;
  /** Fasilitas standar: otomatis dimiliki semua kamar bertipe ini */
  facilityIds: string[];
  sortOrder: number | null;
  isActive: boolean;
};

export const ROOM_TYPE_FORM_DEFAULTS: RoomTypeFormValues = {
  name: "",
  description: "",
  basePrice: null,
  sizeSqm: null,
  capacity: 1,
  facilityIds: [],
  sortOrder: null,
  isActive: true,
};

export const roomTypeSchema = z.object({
  name: nameField("Nama tipe", 40),
  description: optionalText("Deskripsi", 1000),
  basePrice: z
    .number({ invalid_type_error: "Harga dasar wajib diisi", required_error: "Harga dasar wajib diisi" })
    .int("Harga harus bilangan bulat")
    .min(1, "Harga harus lebih dari 0")
    .max(1_000_000_000, "Harga terlalu besar"),
  sizeSqm: z.number().positive("Luas harus lebih dari 0").max(1000, "Luas maksimal 1.000 m²").nullable(),
  capacity: z
    .number({ invalid_type_error: "Kapasitas wajib diisi", required_error: "Kapasitas wajib diisi" })
    .int("Kapasitas harus bilangan bulat")
    .min(1, "Kapasitas minimal 1 orang")
    .max(10, "Kapasitas maksimal 10 orang"),
  facilityIds: z.array(z.string()).max(50),
  sortOrder: sortOrderField,
  isActive: z.boolean(),
});

export type RoomTypeData = z.output<typeof roomTypeSchema>;
