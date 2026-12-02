import { Request, Response } from "express";
import * as dashboardService from "../../services/dashboard/dashboard.service";

export async function getDashboard(req: Request, res: Response) {
  res.json(await dashboardService.dashboardFor(req.user!));
}
