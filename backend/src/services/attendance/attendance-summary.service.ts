import { Types } from "mongoose";
import Attendance from "../../modules/attendance/attendance.module";
import LeaveRequest from "../../modules/leave/leave-request.module";
import { holidayDateSet } from "../holiday/holiday.service";
import { companyDateKey, eachDay, isWeekend, monthRange, utcDateToKey } from "../../shared/dates";

/** Approved leave days per user that fall within [start, end], as sets of date keys. */
export async function approvedLeaveDays(userIds: Types.ObjectId[], start: string, end: string) {
  const leaves = await LeaveRequest.find({
    userId: { $in: userIds },
    status: "approved",
    startDate: { $lte: end },
    endDate: { $gte: start },
  }).lean();
  const result = new Map<string, Set<string>>();
  for (const leave of leaves) {
    const set = result.get(leave.userId.toString()) ?? new Set<string>();
    for (const day of eachDay(leave.startDate < start ? start : leave.startDate, leave.endDate > end ? end : leave.endDate)) {
      set.add(day);
    }
    result.set(leave.userId.toString(), set);
  }
  return result;
}

export interface MonthSummary {
  workingDays: number;
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  avgWorkedHours: number | null;
}

/**
 * Attendance summary per user for a month. Only days up to today and on/after
 * the user's start date count, so a new joiner isn't marked absent before joining.
 */
export async function monthSummaries(
  users: { _id: Types.ObjectId; joiningDate?: Date | null; createdAt: Date }[],
  month: string,
) {
  const { start, end } = monthRange(month);
  const today = companyDateKey();
  const lastCounted = end < today ? end : today;
  const ids = users.map((user) => user._id);
  const [holidays, records, leaveDays] = await Promise.all([
    holidayDateSet(start, end),
    Attendance.find({ userId: { $in: ids }, date: { $gte: start, $lte: end } }).lean(),
    approvedLeaveDays(ids, start, end),
  ]);

  const summaries = new Map<string, MonthSummary>();
  for (const user of users) {
    const key = user._id.toString();
    const startedOn = utcDateToKey(user.joiningDate ?? user.createdAt);
    const countedDays = start > lastCounted
      ? []
      : eachDay(start, lastCounted).filter((day) => day >= startedOn && !isWeekend(day) && !holidays.has(day));
    const own = records.filter((record) => record.userId.toString() === key);
    const presentDays = new Set(own.map((record) => record.date));
    const leaves = leaveDays.get(key) ?? new Set<string>();
    const worked = own.filter((record) => record.workedMinutes != null);

    summaries.set(key, {
      workingDays: countedDays.length,
      present: own.length,
      late: own.filter((record) => record.isLate).length,
      onLeave: countedDays.filter((day) => leaves.has(day) && !presentDays.has(day)).length,
      absent: countedDays.filter((day) => !presentDays.has(day) && !leaves.has(day) && day < today).length,
      avgWorkedHours: worked.length
        ? Math.round((worked.reduce((sum, record) => sum + (record.workedMinutes ?? 0), 0) / worked.length / 60) * 10) / 10
        : null,
    });
  }
  return summaries;
}
