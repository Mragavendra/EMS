import Holiday from "../../modules/holiday/holiday.module";
import { conflict, notFound } from "../../shared/errors";
import { companyDateKey } from "../../shared/dates";
import { recordAudit } from "../audit/audit.service";
import type { Actor } from "../../middleware/auth.middleware";
import type { CreateHolidayInput, UpdateHolidayInput } from "../../validations/holiday/holiday.validation";

/** Holiday dates between two keys, as a Set for quick "is this a holiday?" checks. */
export async function holidayDateSet(start: string, end: string) {
  const holidays = await Holiday.find({ date: { $gte: start, $lte: end } }).select("date").lean();
  return new Set(holidays.map((holiday) => holiday.date));
}

export function listHolidays(year = Number(companyDateKey().slice(0, 4))) {
  return Holiday.find({ date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } }).sort({ date: 1 });
}

export function upcomingHolidays(limit = 3) {
  return Holiday.find({ date: { $gte: companyDateKey() } }).sort({ date: 1 }).limit(limit);
}

export async function createHoliday(actor: Actor, input: CreateHolidayInput) {
  if (await Holiday.exists({ date: input.date })) throw conflict("There is already a holiday on this date");
  const holiday = await Holiday.create(input);
  await recordAudit({ actor: actor.id, action: "holiday.created", entityType: "holiday", entityId: holiday._id, summary: `Added holiday ${holiday.name} on ${holiday.date}` });
  return holiday;
}

export async function updateHoliday(actor: Actor, id: string, input: UpdateHolidayInput) {
  if (input.date && (await Holiday.exists({ date: input.date, _id: { $ne: id } }))) {
    throw conflict("There is already a holiday on this date");
  }
  const holiday = await Holiday.findByIdAndUpdate(id, input, { returnDocument: "after", runValidators: true });
  if (!holiday) throw notFound("Holiday");
  await recordAudit({ actor: actor.id, action: "holiday.updated", entityType: "holiday", entityId: holiday._id, summary: `Updated holiday ${holiday.name} (${holiday.date})` });
  return holiday;
}

export async function deleteHoliday(actor: Actor, id: string) {
  const holiday = await Holiday.findByIdAndDelete(id);
  if (!holiday) throw notFound("Holiday");
  await recordAudit({ actor: actor.id, action: "holiday.deleted", entityType: "holiday", entityId: holiday._id, summary: `Removed holiday ${holiday.name} (${holiday.date})` });
}
