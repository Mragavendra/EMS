import { z } from "zod";
import { timeOfDay } from "../../shared/validation";

const days = z.number().min(0).max(365);

export const updateSettingsSchema = z.object({
  companyName: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  workStart: timeOfDay.optional(),
  weekendDays: z.array(z.number().int().min(0).max(6)).max(6).optional(),
  leaveAllowance: z.object({ casual: days, sick: days, earned: days }).optional(),
  earnedCarryForwardMax: days.optional(),
  prorateNewJoiners: z.boolean().optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
