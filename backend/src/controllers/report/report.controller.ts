import { Request, Response } from "express";
import { parse } from "../../shared/validation";
import { attendanceReportQuerySchema, leaveReportQuerySchema, taskReportQuerySchema } from "../../validations/report/report.validation";
import * as reportsService from "../../services/report/report.service";

export async function tasks(req: Request, res: Response) {
  const { departmentId } = parse(taskReportQuerySchema, req.query);
  res.json(await reportsService.taskReport(req.user!, departmentId));
}

export async function attendance(req: Request, res: Response) {
  const { month, departmentId } = parse(attendanceReportQuerySchema, req.query);
  res.json(await reportsService.attendanceReport(req.user!, month, departmentId));
}

export async function leave(req: Request, res: Response) {
  const { year, departmentId } = parse(leaveReportQuerySchema, req.query);
  res.json(await reportsService.leaveReport(req.user!, year, departmentId));
}
