import { z } from "zod";
import { dateKey, monthKey, objectId, timeOfDay } from "../../shared/validation";

export const monthQuerySchema = z.object({ month: monthKey.optional() });
export const teamQuerySchema = z.object({ date: dateKey.optional(), departmentId: objectId.optional() });

const reason = z.string().trim().min(3, "must be at least 3 characters").max(500);

export const correctionSchema = z.object({ checkIn: timeOfDay, checkOut: timeOfDay.nullable().optional(), reason });
export const removeCorrectionSchema = z.object({ reason });

export type CorrectionInput = z.infer<typeof correctionSchema>;
