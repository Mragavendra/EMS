import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import { createHolidaySchema, holidayYearQuerySchema, updateHolidaySchema } from "../../validations/holiday/holiday.validation";
import * as holidaysService from "../../services/holiday/holiday.service";

export async function list(req: Request, res: Response) {
  const { year } = parse(holidayYearQuerySchema, req.query);
  res.json(await holidaysService.listHolidays(year));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await holidaysService.createHoliday(req.user!, parse(createHolidaySchema, req.body)));
}

export async function update(req: Request, res: Response) {
  res.json(await holidaysService.updateHoliday(req.user!, parse(objectId, req.params.id), parse(updateHolidaySchema, req.body)));
}

export async function remove(req: Request, res: Response) {
  await holidaysService.deleteHoliday(req.user!, parse(objectId, req.params.id));
  res.status(204).end();
}
