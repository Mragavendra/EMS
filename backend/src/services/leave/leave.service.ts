import { Types } from "mongoose";
import LeaveRequest, { LeaveType } from "../../modules/leave/leave-request.module";
import User, { USER_SUMMARY } from "../../modules/user/user.module";
import Holiday from "../../modules/holiday/holiday.module";
import { holidayDateSet } from "../holiday/holiday.service";
import { allowanceFor, leaveBalance } from "./leave-balance.service";
import { recordAudit } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import { badRequest, conflict, forbidden, notFound } from "../../shared/errors";
import { paginate } from "../../shared/validation";
import { addDays, companyDateKey, monthRange, workingDays } from "../../shared/dates";
import { logger } from "../../shared/logger";
import type { Actor } from "../../middleware/auth.middleware";
import type { ApprovalsQuery, DecisionInput, RequestLeaveInput } from "../../validations/leave/leave.validation";

const POPULATE = [
  { path: "userId", select: USER_SUMMARY },
  { path: "reviewedBy", select: "name role" },
];

export const currentYear = () => Number(companyDateKey().slice(0, 4));

/** Working days an employee's request may wait for their manager before admins are asked too. */
export const ESCALATE_AFTER_WORKING_DAYS = 2;

type Person = { _id: Types.ObjectId; role: string; managerId?: Types.ObjectId | null };

// ---------- Rules ----------

async function activeAdminIds() {
  return (await User.find({ role: "admin", isActive: true }).select("_id")).map((admin) => admin._id);
}

/** Whether someone is on approved leave today. */
export async function isAwayToday(userId: Types.ObjectId) {
  const today = companyDateKey();
  return Boolean(await LeaveRequest.exists({ userId, status: "approved", startDate: { $lte: today }, endDate: { $gte: today } }));
}

/**
 * Who approves a person's leave: an employee's manager, or every active admin for managers.
 * If the manager is away or inactive, admins are included and the request counts as escalated.
 */
async function approversFor(owner: Person) {
  if (owner.role === "employee" && owner.managerId) {
    const manager = await User.findOne({ _id: owner.managerId, role: "manager", isActive: true }).select("_id");
    if (manager && !(await isAwayToday(manager._id))) return { ids: [manager._id], escalated: false };
    return { ids: [...(manager ? [manager._id] : []), ...(await activeAdminIds())], escalated: true };
  }
  return { ids: await activeAdminIds(), escalated: false };
}

/** Admins can review anyone's leave; managers only their own employees'. Nobody reviews their own. */
function canReview(actor: Actor, owner: Person) {
  if (owner._id.toString() === actor.id) return false;
  if (actor.role === "admin") return true;
  return actor.role === "manager" && owner.managerId?.toString() === actor.id;
}

async function requireReviewableOwner(actor: Actor, userId: Types.ObjectId | string, what = "Leave request") {
  const owner = await User.findById(userId);
  if (!owner || !canReview(actor, owner)) throw notFound(what);
  return owner;
}

async function requireBalance(userId: Types.ObjectId | string, type: LeaveType, year: number, days: number, excludeId?: Types.ObjectId) {
  if (allowanceFor(type) === null) return;
  const row = (await leaveBalance(userId, year, excludeId)).find((entry) => entry.type === type)!;
  if (row.remaining! < days) throw badRequest(`Not enough ${type} leave: ${row.remaining} day(s) remaining, ${days} requested`);
}

/** Colleagues whose leave matters when deciding: the same manager's team, or other managers for a manager. */
async function peersOf(owner: Person) {
  const filter: Record<string, unknown> = owner.role === "employee" && owner.managerId ? { managerId: owner.managerId, role: "employee" } : { role: "manager" };
  return (await User.find({ ...filter, isActive: true, _id: { $ne: owner._id } }).select("_id")).map((peer) => peer._id);
}

const yearRange = (year: number) => ({ $gte: `${year}-01-01`, $lte: `${year}-12-31` });

// ---------- Balances & history ----------

export function leaveTypes() {
  return (["casual", "sick", "earned", "unpaid"] as LeaveType[]).map((type) => ({ type, allowance: allowanceFor(type) }));
}

/** Own balance, or a team member's for their manager / an admin. */
export async function balanceFor(actor: Actor, userId = actor.id, year = currentYear()) {
  if (userId !== actor.id) await requireReviewableOwner(actor, userId, "User");
  return { year, balances: await leaveBalance(userId, year) };
}

export function myRequests(actor: Actor, year = currentYear()) {
  return LeaveRequest.find({ userId: actor.id, startDate: yearRange(year) }).populate(POPULATE).sort({ startDate: -1 });
}

export async function requestsForPerson(actor: Actor, userId: string, year = currentYear()) {
  await requireReviewableOwner(actor, userId, "User");
  return LeaveRequest.find({ userId, startDate: yearRange(year) }).populate(POPULATE).sort({ startDate: -1 });
}

// ---------- Requesting ----------

export async function requestLeave(actor: Actor, input: RequestLeaveInput) {
  if (input.endDate < input.startDate) throw badRequest("endDate must be on or after startDate");
  if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) throw badRequest("Leave can't span two calendar years. Submit one request per year.");
  const owner = await User.findById(actor.id);
  if (!owner) throw notFound("User");
  if (owner.role === "admin") throw forbidden("Administrators don't submit leave requests here");

  const days = workingDays(input.startDate, input.endDate, await holidayDateSet(input.startDate, input.endDate)).length;
  if (days === 0) throw badRequest("The selected dates are all weekends or holidays");
  const overlapping = await LeaveRequest.exists({
    userId: owner._id, status: { $in: ["pending", "approved"] }, startDate: { $lte: input.endDate }, endDate: { $gte: input.startDate },
  });
  if (overlapping) throw conflict("You already have a leave request covering some of these dates");
  await requireBalance(owner._id, input.type, Number(input.startDate.slice(0, 4)), days);

  const approvers = await approversFor(owner);
  const request = await LeaveRequest.create({ ...input, userId: owner._id, days, escalatedAt: approvers.escalated ? new Date() : null });
  await recordAudit({ actor: owner._id, action: "leave.requested", entityType: "leave", entityId: request._id, summary: `${owner.name} requested ${days} day(s) of ${input.type} leave (${input.startDate} – ${input.endDate})` });
  await notify(approvers.ids, {
    type: "leave.requested",
    message: `${owner.name} requested ${days} day(s) of ${input.type} leave from ${input.startDate} to ${input.endDate}.`,
    link: "/leave?tab=approvals",
    emailSubject: `Leave request from ${owner.name}`,
  });
  await request.populate(POPULATE);
  return request;
}

/** The requester can cancel a pending request, or an approved one that hasn't started yet. */
export async function cancelRequest(actor: Actor, id: string) {
  const request = await LeaveRequest.findOne({ _id: id, userId: actor.id });
  if (!request) throw notFound("Leave request");
  const wasApproved = request.status === "approved";
  if (!(request.status === "pending" || (wasApproved && request.startDate > companyDateKey()))) {
    throw conflict(wasApproved ? "Leave that has already started can't be cancelled" : `This request is already ${request.status}`);
  }
  request.status = "cancelled";
  await request.save();
  await recordAudit({ actor: actor.id, action: "leave.cancelled", entityType: "leave", entityId: request._id, summary: `${actor.name} cancelled ${request.type} leave (${request.startDate} – ${request.endDate})` });
  const owner = await User.findById(actor.id);
  if (owner) {
    await notify((await approversFor(owner)).ids, {
      type: "leave.cancelled",
      message: `${owner.name} cancelled their ${wasApproved ? "approved " : ""}${request.type} leave from ${request.startDate} to ${request.endDate}.`,
      link: "/leave?tab=approvals",
    });
  }
  await request.populate(POPULATE);
  return request;
}

// ---------- Approving ----------

/** Requests the actor can review: a manager's team, or everyone else's for admins. */
export async function approvalQueue(actor: Actor, query: ApprovalsQuery) {
  const filter: Record<string, unknown> = {};
  if (query.status !== "all") filter.status = query.status;
  if (actor.role === "manager") {
    const team = await User.find({ managerId: actor.id, role: "employee" }).select("_id");
    filter.userId = { $in: team.map((member) => member._id) };
  } else {
    filter.userId = { $ne: new Types.ObjectId(actor.id) };
  }
  const [items, total] = await Promise.all([
    LeaveRequest.find(filter).populate(POPULATE).sort({ status: 1, startDate: 1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    LeaveRequest.countDocuments(filter),
  ]);
  return paginate(items, total, query.page, query.limit);
}

/** Everything an approver needs to decide: balance, who else is off, and recent history. */
export async function decisionContext(actor: Actor, id: string) {
  const request = await LeaveRequest.findById(id);
  if (!request) throw notFound("Leave request");
  const owner = await requireReviewableOwner(actor, request.userId);
  const peers = await peersOf(owner);
  const [balances, overlapping, history] = await Promise.all([
    leaveBalance(owner._id, Number(request.startDate.slice(0, 4))),
    LeaveRequest.find({ userId: { $in: peers }, status: { $in: ["approved", "pending"] }, startDate: { $lte: request.endDate }, endDate: { $gte: request.startDate } })
      .populate("userId", "name designation")
      .sort({ startDate: 1 }),
    LeaveRequest.find({ userId: owner._id, _id: { $ne: request._id } }).sort({ startDate: -1 }).limit(5),
  ]);
  return { balances, overlapping, history, teamSize: peers.length + 1 };
}

export async function decide(actor: Actor, id: string, input: DecisionInput) {
  const request = await LeaveRequest.findById(id);
  if (!request) throw notFound("Leave request");
  const owner = await requireReviewableOwner(actor, request.userId);
  if (request.status !== "pending") throw conflict(`This request is already ${request.status}`);
  if (input.status === "rejected" && !input.note) throw badRequest("Add a note explaining why the request is rejected");
  if (input.status === "approved") await requireBalance(owner._id, request.type, Number(request.startDate.slice(0, 4)), request.days, request._id);

  request.status = input.status;
  request.reviewedBy = new Types.ObjectId(actor.id);
  request.reviewedAt = new Date();
  request.reviewNote = input.note;
  await request.save();
  await recordAudit({
    actor: actor.id, action: `leave.${input.status}`, entityType: "leave", entityId: request._id,
    summary: `${input.status === "approved" ? "Approved" : "Rejected"} ${owner.name}'s ${request.type} leave (${request.startDate} – ${request.endDate})`,
  });
  await notify(owner._id, {
    type: `leave.${input.status}`,
    message: `Your ${request.type} leave from ${request.startDate} to ${request.endDate} was ${input.status} by ${actor.name}${input.note ? `: ${input.note}` : "."}`,
    link: "/leave",
    emailSubject: `Leave request ${input.status}`,
  });
  await request.populate(POPULATE);
  return request;
}

// ---------- Team calendar ----------

/** Who is off when, for a month. Managers and admins also see pending requests and leave types. */
export async function calendar(actor: Actor, month = companyDateKey().slice(0, 7), departmentId?: string) {
  const { start, end } = monthRange(month);
  const me = await User.findById(actor.id);
  if (!me) throw notFound("User");
  let people: Types.ObjectId[];
  if (me.role === "admin") {
    people = (await User.find({ isActive: true, role: { $ne: "admin" }, ...(departmentId ? { departmentId } : {}) }).select("_id")).map((u) => u._id);
  } else if (me.role === "manager") {
    people = [me._id, ...(await User.find({ managerId: me._id, role: "employee", isActive: true }).select("_id")).map((u) => u._id)];
  } else {
    people = [me._id, ...(await peersOf(me))];
  }
  const detailed = me.role !== "employee";
  const [entries, holidays] = await Promise.all([
    LeaveRequest.find({ userId: { $in: people }, status: { $in: detailed ? ["approved", "pending"] : ["approved"] }, startDate: { $lte: end }, endDate: { $gte: start } })
      .populate("userId", "name designation")
      .sort({ startDate: 1 })
      .lean(),
    Holiday.find({ date: { $gte: start, $lte: end } }).sort({ date: 1 }).lean(),
  ]);
  return {
    month,
    holidays,
    entries: entries.map((entry) => ({
      _id: entry._id,
      user: entry.userId,
      startDate: entry.startDate,
      endDate: entry.endDate,
      status: entry.status,
      days: entry.days,
      // Colleagues see that someone is away, not why.
      type: detailed || entry.userId._id.equals(me._id) ? entry.type : null,
    })),
  };
}

// ---------- Background job ----------

/** Sends employee requests that have waited too long for their manager to the admins, once. */
export async function escalateStaleRequests() {
  const today = companyDateKey();
  const pending = await LeaveRequest.find({ status: "pending", escalatedAt: null }).populate<{ userId: { _id: unknown; name: string; role: string } }>("userId", "name role");
  const admins = await activeAdminIds();
  let escalated = 0;
  for (const request of pending) {
    if (request.userId?.role !== "employee") continue;
    const submitted = companyDateKey(request.createdAt);
    if (submitted >= today) continue;
    const waited = workingDays(addDays(submitted, 1), today, await holidayDateSet(submitted, today)).length;
    if (waited < ESCALATE_AFTER_WORKING_DAYS) continue;
    await LeaveRequest.updateOne({ _id: request._id }, { escalatedAt: new Date() });
    await notify(admins, {
      type: "leave.escalated",
      message: `${request.userId.name}'s ${request.type} leave (${request.startDate} – ${request.endDate}) has waited ${waited} working days for their manager.`,
      link: "/leave?tab=approvals",
    });
    escalated++;
  }
  if (escalated) logger.info({ count: escalated }, "Escalated leave requests");
}
