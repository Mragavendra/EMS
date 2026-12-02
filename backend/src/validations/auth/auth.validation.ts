import { z } from "zod";
import { email, optionalText, password, personName } from "../../shared/validation";

export const loginSchema = z.object({ email, password: z.string().min(1, "is required") });

/** Self-service profile fields. HR fields (role, department, manager, joining date) are admin-only. */
export const updateProfileSchema = z.object({
  name: personName.optional(),
  phone: optionalText(30),
  address: optionalText(500),
  dateOfBirth: z.iso.date().nullable().optional(),
  emergencyContact: z.object({ name: optionalText(120), phone: optionalText(30), relation: optionalText(60) }).optional(),
  email: email.optional(),
  /** Required when changing email. */
  currentPassword: z.string().optional(),
});

export const changePasswordSchema = z.object({ currentPassword: z.string().min(1, "is required"), newPassword: password });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: z.string().min(1).max(200), password });

export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
