import { z } from "zod";
import { email, objectId, optionalText, pagination, password, personName } from "../../shared/validation";
import { ROLES } from "../../modules/user/user.module";

/** HR fields that only admins set. */
const hrFields = {
  departmentId: objectId.nullable().optional(),
  designation: optionalText(120),
  phone: optionalText(30),
  joiningDate: z.iso.date().nullable().optional(),
};

export const listUsersQuerySchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  role: z.enum(ROLES).optional(),
  departmentId: objectId.optional(),
  managerId: objectId.optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  sort: z.enum(["name", "-createdAt", "employeeCode"]).default("name"),
});

export const createUserSchema = z.object({
  name: personName,
  email,
  role: z.enum(ROLES),
  managerId: objectId.optional(),
  temporaryPassword: password,
  ...hrFields,
});

export const updateUserSchema = z.object({
  name: personName.optional(),
  email: email.optional(),
  role: z.enum(ROLES).optional(),
  managerId: objectId.optional(),
  /** Required when a manager who still has employees stops being a manager. */
  reassignToManagerId: objectId.optional(),
  ...hrFields,
});

export const setStatusSchema = z.object({ isActive: z.boolean(), reassignToManagerId: objectId.optional() });
export const resetUserPasswordSchema = z.object({ temporaryPassword: password });

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type SetStatusInput = z.infer<typeof setStatusSchema>;
