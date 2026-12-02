import { z } from "zod";
import { dateKey, monthKey, objectId, pagination, yearNumber } from "../../shared/validation";
import { LEAVE_TYPES } from "../../modules/leave/leave-request.module";

export const yearQuerySchema = z.object({ year: yearNumber.optional() });
export const balanceQuerySchema = z.object({ userId: objectId.optional(), year: yearNumber.optional() });
export const adjustmentsQuerySchema = z.object({ userId: objectId, year: yearNumber.optional() });
export const calendarQuerySchema = z.object({ month: monthKey.optional(), departmentId: objectId.optional() });
export const approvalsQuerySchema = pagination.extend({
  status: z.enum(["pending", "approved", "rejected", "cancelled", "all"]).default("pending"),
});

export const requestLeaveSchema = z.object({
  type: z.enum(LEAVE_TYPES),
  startDate: dateKey,
  endDate: dateKey,
  reason: z.string().trim().min(3, "must be at least 3 characters").max(1000),
});

export const decisionSchema = z.object({ status: z.enum(["approved", "rejected"]), note: z.string().trim().max(500).optional() });

export const adjustmentSchema = z.object({
  userId: objectId,
  year: z.number().int().min(2000).max(2100),
  type: z.enum(["casual", "sick", "earned"]),
  days: z.number().min(-365).max(365).refine((n) => n !== 0 && Number.isInteger(n * 2), { message: "must be a non-zero whole or half number of days" }),
  reason: z.string().trim().min(3, "must be at least 3 characters").max(500),
});

export type RequestLeaveInput = z.infer<typeof requestLeaveSchema>;
export type DecisionInput = z.infer<typeof decisionSchema>;
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
export type ApprovalsQuery = z.infer<typeof approvalsQuerySchema>;
