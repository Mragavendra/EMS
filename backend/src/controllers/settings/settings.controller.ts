import { Request, Response } from "express";
import { parse } from "../../shared/validation";
import { updateSettingsSchema } from "../../validations/settings/settings.validation";
import * as settingsService from "../../services/settings/settings.service";

export function getSettings(_req: Request, res: Response) {
  res.json(settingsService.settings());
}

export async function updateSettings(req: Request, res: Response) {
  const input = parse(updateSettingsSchema, req.body);
  res.json(await settingsService.updateSettings(req.user!, input));
}
