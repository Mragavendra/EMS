import Attendance from "../../modules/attendance/attendance.module";
import User from "../../modules/user/user.module";
import Department from "../../modules/department/department.module";
import Holiday from "../../modules/holiday/holiday.module";
import LeaveRequest from "../../modules/leave/leave-request.module";
import { settings } from "../settings/settings.service";
import { recordAudit } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import { approvedLeaveDays, monthSummaries } from "./attendance-summary.service";
import { badRequest, conflict, notFound } from "../../shared/errors";
import { companyDateKey, companyDateTime, companyTime, isWeekend, monthRange } from "../../shared/dates";
import { logger } from "../../shared/logger";
import type { Actor } from "../../middleware/auth.middleware";
import type { CorrectionInput } from "../../validations/attendance/attendance.validation";

const thisMonth = () => companyDateKey().slice(0, 7);

// ---------- Self service ----------

export async function checkIn(actor: Actor) {
  const now = new Date();
  const date = companyDateKey(now);
  if (await Attendance.exists({ userId: actor.id, date })) throw conflict("You have already checked in today");
  return Attendance.create({ userId: actor.id, date, checkIn: now, isLate: companyTime(now) > settings().workStart });
}

export async function checkOut(actor: Actor) {
  const now = new Date();
  const record = await Attendance.findOne({ userId: actor.id, date: companyDateKey(now) });
  if (!record) throw badRequest("You haven't checked in today");
  if (record.checkOut) throw conflict("You have already checked out today");
  record.checkOut = now;
  record.workedMinutes = Math.round((now.getTime() - record.checkIn.getTime()) / 60000);
  await record.save();
  return record;
}

export async function today(actor: Actor) {
  const date = companyDateKey();
  const record = await Attendance.findOne({ userId: actor.id, date });
  return { date, workStart: settings().workStart, timezone: settings().timezone, record };
}

/** A person's month: daily records, holidays, approved leave and a summary. */
export async function month(userId: string, monthKey = thisMonth()) {
  const user = await User.findById(userId).select("name joiningDate createdAt");
  if (!user) throw notFound("User");
  const { start, end } = monthRange(monthKey);
  const [records, holidays, leaveDays, summaries] = await Promise.all([
    Attendance.find({ userId, date: { $gte: start, $lte: end } }).sort({ date: 1 }),
    Holiday.find({ date: { $gte: start, $lte: end } }).sort({ date: 1 }),
    approvedLeaveDays([user._id], start, end),
    monthSummaries([user], monthKey),
  ]);
  return {
    month: monthKey,
    today: companyDateKey(),
    weekendDays: settings().weekendDays,
    user: { _id: user._id, name: user.name },
    records,
    holidays,
    leaveDays: [...(leaveDays.get(user.id) ?? [])].sort(),
    summary: summaries.get(user.id),
  };
}

// ---------- Managers and admins ----------

/** People an actor may see attendance for: a manager's team, or (admins) every manager and employee. */
function peopleFilter(actor: Actor, departmentId?: string): Record<string, unknown> {
  const filter: Record<string, unknown> = { isActive: true };
  if (actor.role === "manager") {
    filter.managerId = actor.id;
    filter.role = "employee";
  } else {
    filter.role = { $in: ["manager", "employee"] };
  }
  if (departmentId) filter.departmentId = departmentId;
  return filter;
}

async function requirePersonInScope(actor: Actor, userId: string) {
  const person = await User.findOne({ _id: userId, ...peopleFilter(actor), isActive: { $in: [true, false] } }).select("name");
  if (!person) throw notFound("User");
  return person;
}

export async function monthForPerson(actor: Actor, userId: string, monthKey?: string) {
  await requirePersonInScope(actor, userId);
  return month(userId, monthKey);
}

/** Who is present, late, on leave or absent on a given day. */
export async function teamDay(actor: Actor, date = companyDateKey(), departmentId?: string) {
  const people = await User.find(peopleFilter(actor, departmentId))
    .select("name email employeeCode designation role departmentId avatarFileId")
    .populate({ path: "departmentId", model: Department, select: "name" })
    .sort({ name: 1 });
  const ids = people.map((person) => person._id);
  const [records, holiday, leaves] = await Promise.all([
    Attendance.find({ userId: { $in: ids }, date }).lean(),
    Holiday.findOne({ date }).lean(),
    LeaveRequest.find({ userId: { $in: ids }, status: "approved", startDate: { $lte: date }, endDate: { $gte: date } }).lean(),
  ]);
  const recordBy = new Map(records.map((record) => [record.userId.toString(), record]));
  const leaveBy = new Map(leaves.map((leave) => [leave.userId.toString(), leave]));
  const nonWorking = isWeekend(date) || Boolean(holiday);
  const isPast = date < companyDateKey();

  const rows = people.map((person) => {
    const record = recordBy.get(person.id) ?? null;
    const leave = leaveBy.get(person.id) ?? null;
    const status = record
      ? record.isLate ? "late" : "present"
      : leave ? "on_leave"
        : nonWorking ? "off"
          : isPast ? "absent" : "not_checked_in";
    return { user: person, record, leaveType: leave?.type ?? null, status };
  });
  const count = (status: string) => rows.filter((row) => row.status === status).length;
  return {
    date,
    holiday: holiday?.name ?? null,
    weekend: isWeekend(date),
    totals: {
      people: rows.length,
      present: count("present") + count("late"),
      late: count("late"),
      onLeave: count("on_leave"),
      absent: count("absent") + count("not_checked_in"),
    },
    rows,
  };
}

/** Admins (anyone) and managers (own team) can add or fix a day, with a reason. */
export async function correctDay(actor: Actor, userId: string, date: string, input: CorrectionInput) {
  if (date > companyDateKey()) throw badRequest("You can't record attendance for a future date");
  const person = await requirePersonInScope(actor, userId);
  if (input.checkOut && input.checkOut <= input.checkIn) throw badRequest("checkOut must be after checkIn");

  const checkInAt = companyDateTime(date, input.checkIn);
  const checkOutAt = input.checkOut ? companyDateTime(date, input.checkOut) : null;
  const existing = await Attendance.findOne({ userId: person._id, date });
  const record = await Attendance.findOneAndUpdate(
    { userId: person._id, date },
    {
      checkIn: checkInAt,
      checkOut: checkOutAt,
      isLate: input.checkIn > settings().workStart,
      workedMinutes: checkOutAt ? Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60000) : null,
      missedCheckout: !checkOutAt && date < companyDateKey(),
      correctedBy: actor.id,
      correctionReason: input.reason,
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  );
  await recordAudit({
    actor: actor.id, action: existing ? "attendance.corrected" : "attendance.added", entityType: "attendance", entityId: record!._id,
    summary: `${existing ? "Corrected" : "Added"} attendance for ${person.name} on ${date}: ${input.checkIn}–${input.checkOut ?? "no check-out"} (${input.reason})`,
    details: existing ? { checkIn: { from: existing.checkIn, to: checkInAt }, checkOut: { from: existing.checkOut ?? null, to: checkOutAt } } : undefined,
  });
  await notify(person._id, {
    type: "attendance.corrected",
    message: `${actor.name} ${existing ? "corrected" : "added"} your attendance for ${date}: ${input.reason}`,
    link: "/attendance",
  });
  return record;
}

export async function removeDay(actor: Actor, userId: string, date: string, reason: string) {
  if (date > companyDateKey()) throw badRequest("You can't record attendance for a future date");
  const person = await requirePersonInScope(actor, userId);
  const record = await Attendance.findOneAndDelete({ userId: person._id, date });
  if (!record) throw notFound("Attendance record");
  await recordAudit({ actor: actor.id, action: "attendance.deleted", entityType: "attendance", entityId: record._id, summary: `Removed attendance for ${person.name} on ${date} (${reason})` });
  await notify(person._id, { type: "attendance.corrected", message: `${actor.name} removed your attendance for ${date}: ${reason}`, link: "/attendance" });
}

// ---------- Background job ----------

/** Flags past days that never got a check-out, and tells the person to ask for a correction. */
export async function flagMissedCheckouts() {
  const records = await Attendance.find({ checkOut: null, missedCheckout: false, date: { $lt: companyDateKey() } }).select("userId date");
  for (const record of records) {
    await Attendance.updateOne({ _id: record._id }, { missedCheckout: true });
    await notify(record.userId, {
      type: "attendance.missed_checkout",
      message: `You didn't check out on ${record.date}. Ask your manager or an admin to correct it.`,
      link: "/attendance",
    });
  }
  if (records.length) logger.info({ count: records.length }, "Flagged missed check-outs");
}
