import Settings, { ISettings } from "../../modules/settings/settings.module";
import { config } from "../../config/env";
import { badRequest } from "../../shared/errors";
import { recordAudit } from "../audit/audit.service";
import type { Actor } from "../../middleware/auth.middleware";
import type { UpdateSettingsInput } from "../../validations/settings/settings.validation";

export type CompanySettings = Omit<ISettings, "_id" | "updatedAt">;

/** Defaults come from the environment until an admin saves settings. */
export function defaultSettings(): CompanySettings {
  return {
    companyName: "EMS",
    timezone: config.timezone,
    workStart: config.workStart,
    weekendDays: config.weekendDays,
    leaveAllowance: { ...config.leaveAllowance },
    earnedCarryForwardMax: 0,
    prorateNewJoiners: true,
  };
}

let current: CompanySettings = defaultSettings();

/** The company settings currently in effect (kept in memory; refreshed on save). */
export function settings(): CompanySettings {
  return current;
}

/** Loads saved settings from the database. Called once at start-up. */
export async function loadSettings() {
  const saved = await Settings.findById("company").lean();
  current = { ...defaultSettings(), ...withoutMeta(saved) };
  return current;
}

/** Test helper: forget saved settings. */
export function resetSettingsCache() {
  current = defaultSettings();
}

export function isValidTimezone(timezone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Saves an admin's changes, applies them immediately and records what changed. */
export async function updateSettings(actor: Actor, input: UpdateSettingsInput) {
  if (input.timezone && !isValidTimezone(input.timezone)) {
    throw badRequest("timezone: not a recognised IANA timezone (e.g. Asia/Kolkata)");
  }
  const update = { ...input };
  if (update.weekendDays) update.weekendDays = [...new Set(update.weekendDays)].sort();

  const before = { ...current };
  const saved = await Settings.findByIdAndUpdate("company", { ...current, ...update }, { upsert: true, returnDocument: "after", lean: true });
  current = { ...defaultSettings(), ...withoutMeta(saved) };

  const keys = Object.keys(update) as (keyof CompanySettings)[];
  const changes = Object.fromEntries(
    keys
      .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(current[key]))
      .map((key) => [key, { from: before[key], to: current[key] }]),
  );
  if (Object.keys(changes).length) {
    await recordAudit({
      actor: actor.id, action: "settings.updated", entityType: "settings",
      summary: `Updated company settings: ${Object.keys(changes).join(", ")}`, details: changes,
    });
  }
  return current;
}

function withoutMeta(doc: (ISettings & { _id: string }) | null | undefined): Partial<CompanySettings> {
  if (!doc) return {};
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, updatedAt, ...rest } = doc;
  return Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined && value !== null));
}
