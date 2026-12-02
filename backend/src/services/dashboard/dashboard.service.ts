import { Types } from "mongoose";
import User from "../../modules/user/user.module";
import Department from "../../modules/department/department.module";
import Attendance from "../../modules/attendance/attendance.module";
import LeaveRequest from "../../modules/leave/leave-request.module";
import { taskSummary } from "../task/task.service";
import { leaveBalance } from "../leave/leave-balance.service";
import { upcomingHolidays } from "../holiday/holiday.service";
import { recentActivity } from "../audit/audit.service";
import { settings } from "../settings/settings.service";
import { addDays, companyDateKey } from "../../shared/dates";
import type { Actor } from "../../middleware/auth.middleware";

const onLeaveOn = (date: string): Record<string, unknown> => ({ status: "approved", startDate: { $lte: date }, endDate: { $gte: date } });

/** Company-wide numbers for admins. */
async function adminDashboard(actor: Actor, today: string) {
  const peopleIds = (await User.find({ role: { $in: ["manager", "employee"] }, isActive: true }).select("_id")).map((u) => u._id);
  const [byRole, inactive, departments, tasks, present, late, onLeave, pendingLeave, activity, holidays] = await Promise.all([
    User.aggregate<{ _id: string; count: number }>([{ $match: { isActive: true } }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
    User.countDocuments({ isActive: false }),
    Department.countDocuments({ isActive: true }),
    taskSummary({}),
    Attendance.countDocuments({ date: today, userId: { $in: peopleIds } }),
    Attendance.countDocuments({ date: today, userId: { $in: peopleIds }, isLate: true }),
    LeaveRequest.countDocuments({ ...onLeaveOn(today), userId: { $in: peopleIds } }),
    LeaveRequest.countDocuments({ status: "pending", userId: { $ne: new Types.ObjectId(actor.id) } }),
    recentActivity(),
    upcomingHolidays(),
  ]);
  const roles = Object.fromEntries(byRole.map((row) => [row._id, row.count]));
  return {
    role: "admin" as const,
    people: { managers: roles.manager ?? 0, employees: roles.employee ?? 0, inactive, departments },
    tasks,
    attendanceToday: { people: peopleIds.length, present, late, onLeave },
    pendingLeave,
    upcomingHolidays: holidays,
    recentActivity: activity,
  };
}

/** What every non-admin sees about themselves. */
async function personalPanels(actor: Actor, today: string) {
  const myId = new Types.ObjectId(actor.id);
  const [tasks, record, leaveBalances, upcomingLeave, holidays] = await Promise.all([
    taskSummary(actor.role === "manager" ? { assignedBy: myId } : { assignedTo: myId }),
    Attendance.findOne({ userId: myId, date: today }),
    leaveBalance(myId, Number(today.slice(0, 4))),
    LeaveRequest.find({ userId: myId, status: { $in: ["approved", "pending"] }, endDate: { $gte: today } }).sort({ startDate: 1 }).limit(3),
    upcomingHolidays(),
  ]);
  return {
    tasks,
    attendance: { date: today, workStart: settings().workStart, record },
    leaveBalances,
    upcomingLeave,
    upcomingHolidays: holidays,
  };
}

/** Team numbers for managers. */
async function teamPanel(actor: Actor, today: string) {
  const teamIds = (await User.find({ managerId: actor.id, role: "employee", isActive: true }).select("_id")).map((u) => u._id);
  const [present, late, onLeave, pendingApprovals, leaveSoon] = await Promise.all([
    Attendance.countDocuments({ date: today, userId: { $in: teamIds } }),
    Attendance.countDocuments({ date: today, userId: { $in: teamIds }, isLate: true }),
    LeaveRequest.countDocuments({ ...onLeaveOn(today), userId: { $in: teamIds } }),
    LeaveRequest.countDocuments({ status: "pending", userId: { $in: teamIds } }),
    LeaveRequest.find({ status: "approved", userId: { $in: teamIds }, startDate: { $lte: addDays(today, 14) }, endDate: { $gte: today } })
      .populate("userId", "name")
      .sort({ startDate: 1 })
      .limit(5),
  ]);
  return { size: teamIds.length, present, late, onLeave, pendingApprovals, leaveSoon };
}

/** Everything the signed-in user's home page needs, in one call. */
export async function dashboardFor(actor: Actor) {
  const today = companyDateKey();
  if (actor.role === "admin") return adminDashboard(actor, today);
  const personal = await personalPanels(actor, today);
  if (actor.role === "employee") return { role: "employee" as const, ...personal };
  return { role: "manager" as const, ...personal, team: await teamPanel(actor, today) };
}
