import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import {
  adjustmentSchema, adjustmentsQuerySchema, approvalsQuerySchema, balanceQuerySchema, calendarQuerySchema, decisionSchema,
  requestLeaveSchema, yearQuerySchema,
} from "../../validations/leave/leave.validation";
import * as leaveService from "../../services/leave/leave.service";
import * as balanceService from "../../services/leave/leave-balance.service";

// ---------- Balances & history ----------

export function types(_req: Request, res: Response) {
  res.json(leaveService.leaveTypes());
}

export async function balance(req: Request, res: Response) {
  const { userId, year } = parse(balanceQuerySchema, req.query);
  res.json(await leaveService.balanceFor(req.user!, userId, year));
}

export async function myRequests(req: Request, res: Response) {
  const { year } = parse(yearQuerySchema, req.query);
  res.json(await leaveService.myRequests(req.user!, year));
}

export async function personRequests(req: Request, res: Response) {
  const { year } = parse(yearQuerySchema, req.query);
  res.json(await leaveService.requestsForPerson(req.user!, parse(objectId, req.params.id), year));
}

export async function calendar(req: Request, res: Response) {
  const { month, departmentId } = parse(calendarQuerySchema, req.query);
  res.json(await leaveService.calendar(req.user!, month, departmentId));
}

// ---------- Requesting ----------

export async function request(req: Request, res: Response) {
  res.status(201).json(await leaveService.requestLeave(req.user!, parse(requestLeaveSchema, req.body)));
}

export async function cancel(req: Request, res: Response) {
  res.json(await leaveService.cancelRequest(req.user!, parse(objectId, req.params.id)));
}

// ---------- Approving ----------

export async function approvals(req: Request, res: Response) {
  res.json(await leaveService.approvalQueue(req.user!, parse(approvalsQuerySchema, req.query)));
}

export async function context(req: Request, res: Response) {
  res.json(await leaveService.decisionContext(req.user!, parse(objectId, req.params.id)));
}

export async function decide(req: Request, res: Response) {
  res.json(await leaveService.decide(req.user!, parse(objectId, req.params.id), parse(decisionSchema, req.body)));
}

// ---------- Adjustments (admin) ----------

export async function listAdjustments(req: Request, res: Response) {
  const { userId, year } = parse(adjustmentsQuerySchema, req.query);
  res.json(await balanceService.listAdjustments(userId, year ?? leaveService.currentYear()));
}

export async function addAdjustment(req: Request, res: Response) {
  res.status(201).json(await balanceService.addAdjustment(req.user!, parse(adjustmentSchema, req.body)));
}
