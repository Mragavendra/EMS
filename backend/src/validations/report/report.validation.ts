import { z } from "zod";
import { monthKey, objectId, yearNumber } from "../../shared/validation";

export const taskReportQuerySchema = z.object({ departmentId: objectId.optional() });
export const attendanceReportQuerySchema = z.object({ month: monthKey.optional(), departmentId: objectId.optional() });
export const leaveReportQuerySchema = z.object({ year: yearNumber.optional(), departmentId: objectId.optional() });
