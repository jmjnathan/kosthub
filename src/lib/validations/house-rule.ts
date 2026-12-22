import { z } from "zod";
import { nameField, requiredText, sortOrderField } from "@/lib/validations/helpers";

export type HouseRuleFormValues = { title: string; content: string; sortOrder: number | null; isActive: boolean };

export const HOUSE_RULE_FORM_DEFAULTS: HouseRuleFormValues = { title: "", content: "", sortOrder: null, isActive: true };

export const houseRuleSchema = z.object({
  title: nameField("Judul", 100),
  content: requiredText("Isi aturan", 2000),
  sortOrder: sortOrderField,
  isActive: z.boolean(),
});
