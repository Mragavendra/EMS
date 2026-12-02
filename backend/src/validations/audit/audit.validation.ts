import { z } from "zod";
import { dateKey, objectId, pagination } from "../../shared/validation";

export const AUDIT_ENTITIES = ["user", "task", "department", "leave", "holiday", "auth", "settings", "attendance"] as const;

export const auditQuerySchema = pagination.extend({
  entityType: z.enum(AUDIT_ENTITIES).optional(),
  entityId: objectId.optional(),
  actor: objectId.optional(),
  q: z.string().trim().max(100).optional(),
  from: dateKey.optional(),
  to: dateKey.optional(),
});

export type AuditQuery = z.infer<typeof auditQuerySchema>;
