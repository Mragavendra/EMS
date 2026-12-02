import { Request, Response } from "express";
import { dateKey, objectId, parse } from "../../shared/validation";
import { correctionSchema, monthQuerySchema, removeCorrectionSchema, teamQuerySchema } from "../../validations/attendance/attendance.validation";
import * as attendanceService from "../../services/attendance/attendance.service";

export async function checkIn(req: Request, res: Response) {
  res.status(201).json(await attendanceService.checkIn(req.user!));
}

export async function checkOut(req: Request, res: Response) {
  res.json(await attendanceService.checkOut(req.user!));
}

export async function today(req: Request, res: Response) {
  res.json(await attendanceService.today(req.user!));
}

export async function myMonth(req: Request, res: Response) {
  const { month } = parse(monthQuerySchema, req.query);
  res.json(await attendanceService.month(req.user!.id, month));
}

export async function personMonth(req: Request, res: Response) {
  const { month } = parse(monthQuerySchema, req.query);
  res.json(await attendanceService.monthForPerson(req.user!, parse(objectId, req.params.id), month));
}

export async function team(req: Request, res: Response) {
  const { date, departmentId } = parse(teamQuerySchema, req.query);
  res.json(await attendanceService.teamDay(req.user!, date, departmentId));
}

export async function correct(req: Request, res: Response) {
  const userId = parse(objectId, req.params.id);
  const date = parse(dateKey, req.params.date);
  res.json(await attendanceService.correctDay(req.user!, userId, date, parse(correctionSchema, req.body)));
}

export async function remove(req: Request, res: Response) {
  const { reason } = parse(removeCorrectionSchema, req.body);
  await attendanceService.removeDay(req.user!, parse(objectId, req.params.id), parse(dateKey, req.params.date), reason);
  res.status(204).end();
}
