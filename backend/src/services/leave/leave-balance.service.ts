import { Types } from "mongoose";
import LeaveRequest, { LeaveType } from "../../modules/leave/leave-request.module";
import LeaveAdjustment from "../../modules/leave/leave-adjustment.module";
import User from "../../modules/user/user.module";
import { settings } from "../settings/settings.service";
import { utcDateToKey } from "../../shared/dates";
import { notFound } from "../../shared/errors";
import { recordAudit } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import type { Actor } from "../../middleware/auth.middleware";
import type { AdjustmentInput } from "../../validations/leave/leave.validation";

/*
 * Leave entitlement maths: base allowance (reduced in the joining year),
 * carried-forward earned leave, admin adjustments, and what has been used.
 */
type PaidType = "casual" | "sick" | "earned";
export const PAID_TYPES: PaidType[] = ["casual", "sick", "earned"];

/** Base yearly allowance per type (null = unlimited). */
export function allowanceFor(type: LeaveType): number | null {
  return type === "unpaid" ? null : settings().leaveAllowance[type];
}

/**
 * Base allowance for a year. Only an explicit joining date reduces it (proportionally in the
 * joining year, rounded to half days); accounts without one get the full allowance, so staff
 * who were added to EMS after they started aren't short-changed.
 */
function baseEntitlement(type: PaidType, year: number, joinedOn: string | null) {
  const full = settings().leaveAllowance[type];
  if (!joinedOn) return full;
  const startYear = Number(joinedOn.slice(0, 4));
  if (year < startYear) return 0;
  if (year > startYear || !settings().prorateNewJoiners) return full;
  const monthsLeft = 12 - (Number(joinedOn.slice(5, 7)) - 1);
  return Math.round(((full * monthsLeft) / 12) * 2) / 2;
}

async function yearTotals(userId: Types.ObjectId, year: number, excludeRequestId?: Types.ObjectId) {
  const [requests, adjustments] = await Promise.all([
    LeaveRequest.find({
      userId,
      status: { $in: ["approved", "pending"] },
      startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
      ...(excludeRequestId ? { _id: { $ne: excludeRequestId } } : {}),
    }).lean(),
    LeaveAdjustment.find({ userId, year }).lean(),
  ]);
  const sum = (type: LeaveType, status: string) =>
    requests.filter((r) => r.type === type && r.status === status).reduce((total, r) => total + r.days, 0);
  const adjusted = (type: LeaveType) =>
    adjustments.filter((a) => a.type === type).reduce((total, a) => total + a.days, 0);
  return { sum, adjusted };
}

/** Unused earned leave brought into `year`, capped by the carry-forward setting. */
async function carriedForward(userId: Types.ObjectId, year: number, startedOn: string, joinedOn: string | null, depth = 0): Promise<number> {
  const max = settings().earnedCarryForwardMax;
  const prev = year - 1;
  if (max <= 0 || prev < Number(startedOn.slice(0, 4)) || depth > 10) return 0;
  const totals = await yearTotals(userId, prev);
  const remaining =
    baseEntitlement("earned", prev, joinedOn) +
    totals.adjusted("earned") +
    (await carriedForward(userId, prev, startedOn, joinedOn, depth + 1)) -
    totals.sum("earned", "approved");
  return Math.min(max, Math.max(0, remaining));
}

export interface BalanceRow {
  type: LeaveType;
  /** Total entitlement this year: base + carried forward + adjustments (null = unlimited). */
  allowance: number | null;
  base: number | null;
  carriedForward: number;
  adjusted: number;
  used: number;
  pending: number;
  remaining: number | null;
}

/** Leave entitlement, usage and what's left per type for a user in a calendar year. */
export async function leaveBalance(userId: string | Types.ObjectId, year: number, excludeRequestId?: Types.ObjectId): Promise<BalanceRow[]> {
  const user = await User.findById(userId).select("joiningDate createdAt").lean();
  if (!user) return [];
  const joinedOn = user.joiningDate ? utcDateToKey(user.joiningDate) : null;
  const startedOn = joinedOn ?? utcDateToKey(user.createdAt);
  const id = user._id;
  const totals = await yearTotals(id, year, excludeRequestId);
  const carry = await carriedForward(id, year, startedOn, joinedOn);

  const rows: BalanceRow[] = PAID_TYPES.map((type) => {
    const base = baseEntitlement(type, year, joinedOn);
    const carriedForward = type === "earned" ? carry : 0;
    const adjusted = totals.adjusted(type);
    const allowance = base + carriedForward + adjusted;
    const used = totals.sum(type, "approved");
    const pending = totals.sum(type, "pending");
    return { type, allowance, base, carriedForward, adjusted, used, pending, remaining: allowance - used - pending };
  });
  rows.push({
    type: "unpaid", allowance: null, base: null, carriedForward: 0, adjusted: 0,
    used: totals.sum("unpaid", "approved"), pending: totals.sum("unpaid", "pending"), remaining: null,
  });
  return rows;
}

// ---------- Admin adjustments ----------

/** Manual entitlement changes for a person and year. */
export function listAdjustments(userId: string, year: number) {
  return LeaveAdjustment.find({ userId, year }).populate("createdBy", "name").sort({ createdAt: -1 });
}

/** Grants (positive) or removes (negative) days, records why, and tells the person. */
export async function addAdjustment(actor: Actor, input: AdjustmentInput) {
  const owner = await User.findById(input.userId);
  if (!owner || owner.role === "admin") throw notFound("User");
  const adjustment = await LeaveAdjustment.create({ ...input, createdBy: actor.id });
  const verb = input.days > 0 ? "Granted" : "Removed";
  await recordAudit({
    actor: actor.id, action: "leave.adjusted", entityType: "leave", entityId: adjustment._id,
    summary: `${verb} ${Math.abs(input.days)} ${input.type} day(s) ${input.days > 0 ? "to" : "from"} ${owner.name} for ${input.year}: ${input.reason}`,
  });
  await notify(owner._id, {
    type: "leave.adjusted",
    message: `Your ${input.type} leave for ${input.year} was ${input.days > 0 ? "increased" : "reduced"} by ${Math.abs(input.days)} day(s): ${input.reason}`,
    link: "/leave",
  });
  return { adjustment, balances: await leaveBalance(owner._id, input.year) };
}
