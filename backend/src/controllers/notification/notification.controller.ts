import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import { notificationQuerySchema } from "../../validations/notification/notification.validation";
import * as notificationsService from "../../services/notification/notification.service";

export async function list(req: Request, res: Response) {
  res.json(await notificationsService.listForUser(req.user!, parse(notificationQuerySchema, req.query)));
}

export async function markRead(req: Request, res: Response) {
  res.json(await notificationsService.markRead(req.user!, parse(objectId, req.params.id)));
}

export async function markAllRead(req: Request, res: Response) {
  await notificationsService.markAllRead(req.user!);
  res.status(204).end();
}
