import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/dashboard/dashboard.controller";

/** /api/dashboard — role-specific home page data */
const router = Router();
router.use(requireAuth);

router.get("/", controller.getDashboard);

export default router;
