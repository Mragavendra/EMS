import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/audit/audit.controller";

/** /api/audit — admins only */
const router = Router();
router.use(requireAuth, requireRole("admin"));

router.get("/", controller.listAuditLog);

export default router;
