import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/report/report.controller";

/** /api/reports — admins: whole company; managers: own team */
const router = Router();
router.use(requireAuth, requireRole("admin", "manager"));

router.get("/tasks", controller.tasks);
router.get("/attendance", controller.attendance);
router.get("/leave", controller.leave);

export default router;
