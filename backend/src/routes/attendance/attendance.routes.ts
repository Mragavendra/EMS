import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/attendance/attendance.controller";

/** /api/attendance */
const router = Router();
router.use(requireAuth);

// My own attendance
router.post("/check-in", controller.checkIn);
router.post("/check-out", controller.checkOut);
router.get("/today", controller.today);
router.get("/me", controller.myMonth);

// Team views and corrections (admins: everyone; managers: own team)
router.get("/team", requireRole("admin", "manager"), controller.team);
router.get("/user/:id", requireRole("admin", "manager"), controller.personMonth);
router.put("/user/:id/:date", requireRole("admin", "manager"), controller.correct);
router.delete("/user/:id/:date", requireRole("admin", "manager"), controller.remove);

export default router;
