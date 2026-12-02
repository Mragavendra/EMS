import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/leave/leave.controller";

/** /api/leave */
const router = Router();
router.use(requireAuth);

// Balances, history and calendar
router.get("/types", controller.types);
router.get("/balance", controller.balance);
router.get("/me", controller.myRequests);
router.get("/calendar", controller.calendar);
router.get("/user/:id", requireRole("admin", "manager"), controller.personRequests);

// Requesting and cancelling
router.post("/", controller.request);
router.patch("/:id/cancel", controller.cancel);

// Approving (managers: own team; admins: everyone)
router.get("/approvals", requireRole("admin", "manager"), controller.approvals);
router.get("/:id/context", requireRole("admin", "manager"), controller.context);
router.patch("/:id/decision", requireRole("admin", "manager"), controller.decide);

// Balance adjustments (admins)
router.get("/adjustments", requireRole("admin"), controller.listAdjustments);
router.post("/adjustments", requireRole("admin"), controller.addAdjustment);

export default router;
