import { z } from "zod";
import { iconField, nameField, sortOrderField } from "@/lib/validations/helpers";

/** Nama fasilitas: spasi dirapikan, huruf pertama kapital ("kulkas  mini" → "Kulkas mini") */
export const facilityNameSchema = nameField("Nama fasilitas", 40);

export type FacilityFormValues = {
  name: string;
  icon: string | null;
  /** true = fasilitas bersama (dapur, parkir), false = di dalam kamar */
  isShared: boolean;
  sortOrder: number | null;
  isActive: boolean;
};

export const FACILITY_FORM_DEFAULTS: FacilityFormValues = {
  name: "",
  icon: null,
  isShared: false,
  sortOrder: null,
  isActive: true,
};

export const facilitySchema = z.object({
  name: facilityNameSchema,
  icon: iconField,
  isShared: z.boolean(),
  sortOrder: sortOrderField,
  isActive: z.boolean(),
});
