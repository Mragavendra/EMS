import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/notification/notification.controller";

/** /api/notifications — the signed-in user's own notifications */
const router = Router();
router.use(requireAuth);

router.get("/", controller.list);
router.patch("/:id/read", controller.markRead);
router.post("/read-all", controller.markAllRead);

export default router;
