import { z } from "zod";
import { dateKey, yearNumber } from "../../shared/validation";

const holidayName = z.string().trim().min(1, "is required").max(120);

export const holidayYearQuerySchema = z.object({ year: yearNumber.optional() });
export const createHolidaySchema = z.object({ date: dateKey, name: holidayName });
export const updateHolidaySchema = createHolidaySchema.partial();

export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;
export type UpdateHolidayInput = z.infer<typeof updateHolidaySchema>;
