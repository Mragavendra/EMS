import { settings } from "../services/settings/settings.service";

/**
 * Dates without a time (due dates, leave days, holidays, attendance days) are
 * handled as "YYYY-MM-DD" keys in the company timezone. Due dates are stored
 * as UTC midnight of that key so they sort and compare correctly.
 */

const formatters = new Map<string, { key: Intl.DateTimeFormat; time: Intl.DateTimeFormat; parts: Intl.DateTimeFormat }>();

function fmt(timezone = settings().timezone) {
  let entry = formatters.get(timezone);
  if (!entry) {
    entry = {
      key: new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }),
      time: new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
      parts: new Intl.DateTimeFormat("en-US", {
        timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
      }),
    };
    formatters.set(timezone, entry);
  }
  return entry;
}

/** The company-local calendar date of `date` as YYYY-MM-DD. */
export function companyDateKey(date = new Date()) {
  return fmt().key.format(date);
}

/** The company-local wall-clock time of `date` as HH:MM. */
export function companyTime(date = new Date()) {
  return fmt().time.format(date);
}

/** Converts a company-local date and HH:MM time to a real instant. */
export function companyDateTime(key: string, time: string) {
  const [h, m] = time.split(":").map(Number);
  const asUtc = Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)), h, m);
  const offset = (instant: number) => {
    const p = Object.fromEntries(fmt().parts.formatToParts(new Date(instant)).map((part) => [part.type, part.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - instant;
  };
  // Two passes handle DST boundaries.
  let instant = asUtc - offset(asUtc);
  instant = asUtc - offset(instant);
  return new Date(instant);
}

export function keyToUtcDate(key: string) {
  return new Date(`${key}T00:00:00.000Z`);
}

export function utcDateToKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: string, days: number) {
  const date = keyToUtcDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return utcDateToKey(date);
}

/** Start of today (company time) as a UTC-midnight Date, for overdue comparisons. */
export function startOfCompanyToday() {
  return keyToUtcDate(companyDateKey());
}

export function isWeekend(key: string) {
  return settings().weekendDays.includes(keyToUtcDate(key).getUTCDay());
}

/** Every date key from `start` to `end`, inclusive. */
export function eachDay(start: string, end: string) {
  const days: string[] = [];
  for (let key = start; key <= end; key = addDays(key, 1)) days.push(key);
  return days;
}

/** Working days between two keys (inclusive), excluding weekends and the given holidays. */
export function workingDays(start: string, end: string, holidays: Set<string>) {
  return eachDay(start, end).filter((key) => !isWeekend(key) && !holidays.has(key));
}

export function monthRange(month: string) {
  const [year, monthIndex] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}
