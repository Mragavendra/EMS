import { Types } from "mongoose";
import User from "../../modules/user/user.module";
import Department from "../../modules/department/department.module";
import Task from "../../modules/task/task.module";
import LeaveRequest, { LEAVE_TYPES } from "../../modules/leave/leave-request.module";
import { monthSummaries } from "../attendance/attendance-summary.service";
import { companyDateKey, startOfCompanyToday } from "../../shared/dates";
import type { Actor } from "../../middleware/auth.middleware";

/** People a report covers: a manager's team, or (for admins) every manager and employee. */
async function reportPeople(actor: Actor, departmentId?: string, includeManagers = true) {
  const filter: Record<string, unknown> = {};
  if (actor.role === "manager") {
    filter.managerId = actor.id;
    filter.role = "employee";
  } else {
    filter.role = includeManagers ? { $in: ["manager", "employee"] } : "employee";
  }
  if (departmentId) filter.departmentId = departmentId;
  return User.find(filter)
    .select("name email employeeCode designation role isActive departmentId joiningDate createdAt")
    .populate({ path: "departmentId", model: Department, select: "name" })
    .sort({ name: 1 });
}

function personColumns(person: Awaited<ReturnType<typeof reportPeople>>[number]) {
  const department = person.departmentId as unknown as { name?: string } | null;
  return {
    userId: person.id as string,
    employeeCode: person.employeeCode,
    name: person.name,
    email: person.email,
    role: person.role,
    department: department?.name ?? null,
    isActive: person.isActive,
  };
}

/** Task counts and completion rates per person. */
export async function taskReport(actor: Actor, departmentId?: string) {
  const people = await reportPeople(actor, departmentId, false);
  const ids = people.map((person) => person._id);
  // Managers only see work they assigned; admins see all work.
  const match: Record<string, unknown> = { assignedTo: { $in: ids } };
  if (actor.role === "manager") match.assignedBy = new Types.ObjectId(actor.id);

  const rows = await Task.aggregate<{
    _id: unknown; total: number; completed: number; inReview: number; inProgress: number; pending: number; overdue: number; onTime: number;
  }>([
    { $match: match },
    {
      $group: {
        _id: "$assignedTo",
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        inReview: { $sum: { $cond: [{ $eq: ["$status", "in_review"] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
        overdue: {
          $sum: { $cond: [{ $and: [{ $ne: ["$status", "completed"] }, { $lt: ["$dueDate", startOfCompanyToday()] }] }, 1, 0] },
        },
        // Completed by the end of the due date (due dates are stored as UTC midnight).
        onTime: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$status", "completed"] }, { $lt: ["$completedAt", { $add: ["$dueDate", 36 * 60 * 60 * 1000] }] }] },
              1, 0,
            ],
          },
        },
      },
    },
  ]);
  const byUser = new Map(rows.map((row) => [String(row._id), row]));
  return people.map((person) => {
    const row = byUser.get(person.id);
    const total = row?.total ?? 0;
    const completed = row?.completed ?? 0;
    return {
      ...personColumns(person),
      total,
      completed,
      inReview: row?.inReview ?? 0,
      inProgress: row?.inProgress ?? 0,
      pending: row?.pending ?? 0,
      overdue: row?.overdue ?? 0,
      completionRate: total ? Math.round((completed / total) * 100) : null,
      onTimeRate: completed ? Math.round(((row?.onTime ?? 0) / completed) * 100) : null,
    };
  });
}

/** Present, late, leave and absent days per person for a month. */
export async function attendanceReport(actor: Actor, month = companyDateKey().slice(0, 7), departmentId?: string) {
  const people = (await reportPeople(actor, departmentId)).filter((person) => person.isActive);
  const summaries = await monthSummaries(people, month);
  return { month, rows: people.map((person) => ({ ...personColumns(person), ...summaries.get(person.id)! })) };
}

/** Approved leave days taken per person and type for a year. */
export async function leaveReport(actor: Actor, year = Number(companyDateKey().slice(0, 4)), departmentId?: string) {
  const people = await reportPeople(actor, departmentId);
  const usage = await LeaveRequest.aggregate<{ _id: { userId: unknown; type: string }; days: number }>([
    {
      $match: {
        userId: { $in: people.map((person) => person._id) },
        status: "approved",
        startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
      },
    },
    { $group: { _id: { userId: "$userId", type: "$type" }, days: { $sum: "$days" } } },
  ]);
  const used = new Map(usage.map((row) => [`${row._id.userId}|${row._id.type}`, row.days]));
  return {
    year,
    rows: people.map((person) => {
      const byType = Object.fromEntries(LEAVE_TYPES.map((type) => [type, used.get(`${person.id}|${type}`) ?? 0]));
      return { ...personColumns(person), ...byType, total: LEAVE_TYPES.reduce((sum, type) => sum + byType[type], 0) };
    }),
  };
}

