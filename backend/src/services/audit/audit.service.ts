import { Types } from "mongoose";
import AuditLog, { AuditEntity } from "../../modules/audit/audit-log.module";
import { logger } from "../../shared/logger";
import { addDays, keyToUtcDate } from "../../shared/dates";
import { escapeRegex, paginate } from "../../shared/validation";
import type { AuditQuery } from "../../validations/audit/audit.validation";

interface AuditEntry {
  actor?: string | Types.ObjectId | null;
  action: string;
  entityType: AuditEntity;
  entityId?: string | Types.ObjectId | null;
  summary: string;
  details?: Record<string, unknown>;
}

/** Records an audit entry. Failures are logged and never fail the request that caused them. */
export async function recordAudit(entry: AuditEntry) {
  try {
    await AuditLog.create(entry);
  } catch (error) {
    logger.error({ err: error, entry }, "Failed to write audit log");
  }
}

/** Returns {field: {from, to}} for each listed field that changed. */
export function diff<T extends object>(before: T, after: T, fields: (keyof T)[]) {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const field of fields) {
    const from = normalize(before[field]);
    const to = normalize(after[field]);
    if (JSON.stringify(from) !== JSON.stringify(to)) changes[String(field)] = { from, to };
  }
  return changes;
}

function normalize(value: unknown) {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Types.ObjectId) return value.toString();
  return value ?? null;
}

/** Audit history for one entity (e.g. a task's activity tab). */
export function entityHistory(entityType: AuditEntity, entityId: Types.ObjectId, limit = 100) {
  return AuditLog.find({ entityType, entityId }).populate("actor", "name role").sort({ createdAt: -1 }).limit(limit);
}

/** Searchable, paginated audit log for admins. */
export async function searchAuditLog(query: AuditQuery) {
  const filter: Record<string, unknown> = {};
  if (query.entityType) filter.entityType = query.entityType;
  if (query.entityId) filter.entityId = query.entityId;
  if (query.actor) filter.actor = query.actor;
  if (query.q) filter.summary = new RegExp(escapeRegex(query.q), "i");
  if (query.from || query.to) {
    filter.createdAt = {
      ...(query.from ? { $gte: keyToUtcDate(query.from) } : {}),
      ...(query.to ? { $lt: keyToUtcDate(addDays(query.to, 1)) } : {}),
    };
  }
  const [items, total] = await Promise.all([
    AuditLog.find(filter).populate("actor", "name email role").sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit),
    AuditLog.countDocuments(filter),
  ]);
  return paginate(items, total, query.page, query.limit);
}

/** Recent changes for the admin dashboard (sign-ins excluded). */
export function recentActivity(limit = 8) {
  return AuditLog.find({ entityType: { $ne: "auth" } }).populate("actor", "name role").sort({ createdAt: -1 }).limit(limit);
}
