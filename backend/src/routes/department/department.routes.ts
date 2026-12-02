import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import * as controller from "../../controllers/department/department.controller";

/** /api/departments — everyone can read; admins manage */
const router = Router();
router.use(requireAuth);

router.get("/", controller.list);
router.post("/", requireRole("admin"), controller.create);
router.put("/:id", requireRole("admin"), controller.update);
router.delete("/:id", requireRole("admin"), controller.remove);

export default router;
