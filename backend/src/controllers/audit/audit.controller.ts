import { Request, Response } from "express";
import { parse } from "../../shared/validation";
import { auditQuerySchema } from "../../validations/audit/audit.validation";
import * as auditService from "../../services/audit/audit.service";

export async function listAuditLog(req: Request, res: Response) {
  res.json(await auditService.searchAuditLog(parse(auditQuerySchema, req.query)));
}
