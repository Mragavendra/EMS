import { z } from "zod";
import { optionalText } from "../../shared/validation";

const departmentName = z.string().trim().min(1, "is required").max(80);

export const listDepartmentsQuerySchema = z.object({ includeInactive: z.enum(["true", "false"]).optional() });
export const createDepartmentSchema = z.object({ name: departmentName, description: optionalText(500) });
export const updateDepartmentSchema = z.object({
  name: departmentName.optional(),
  description: optionalText(500),
  isActive: z.boolean().optional(),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
