import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/settings/settings.controller";

/** /api/settings */
const router = Router();
router.use(requireAuth);

router.get("/", controller.getSettings);
router.put("/", requireRole("admin"), controller.updateSettings);

export default router;
