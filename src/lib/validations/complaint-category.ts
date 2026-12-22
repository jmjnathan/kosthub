import { z } from "zod";
import { iconField, nameField, sortOrderField } from "@/lib/validations/helpers";

export type ComplaintCategoryFormValues = { name: string; icon: string | null; sortOrder: number | null; isActive: boolean };

export const COMPLAINT_CATEGORY_FORM_DEFAULTS: ComplaintCategoryFormValues = {
  name: "",
  icon: null,
  sortOrder: null,
  isActive: true,
};

export const complaintCategorySchema = z.object({
  name: nameField("Nama kategori", 40),
  icon: iconField,
  sortOrder: sortOrderField,
  isActive: z.boolean(),
});
