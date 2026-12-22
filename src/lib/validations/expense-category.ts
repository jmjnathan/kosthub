import { z } from "zod";
import { nameField, optionalText, sortOrderField } from "@/lib/validations/helpers";

export type ExpenseCategoryFormValues = { name: string; description: string; sortOrder: number | null; isActive: boolean };

export const EXPENSE_CATEGORY_FORM_DEFAULTS: ExpenseCategoryFormValues = {
  name: "",
  description: "",
  sortOrder: null,
  isActive: true,
};

export const expenseCategorySchema = z.object({
  name: nameField("Nama kategori", 40),
  description: optionalText("Keterangan", 200),
  sortOrder: sortOrderField,
  isActive: z.boolean(),
});
