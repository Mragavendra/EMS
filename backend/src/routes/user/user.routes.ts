import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import { avatarUpload } from "../../middleware/upload";
import * as controller from "../../controllers/user/user.controller";

/** /api/users — the people directory */
const router = Router();
router.use(requireAuth);

// Directory
router.get("/", requireRole("admin", "manager"), controller.list);
router.get("/managers", requireRole("admin"), controller.listManagers);
router.get("/team", requireRole("manager"), controller.listMyTeam);
router.get("/:id", controller.getOne);

// Profile photos (own photo, or anyone's for admins)
router.get("/:id/avatar", controller.getPhoto);
router.put("/:id/avatar", avatarUpload, controller.setPhoto);
router.delete("/:id/avatar", controller.removePhoto);

// Account management (admins)
router.post("/", requireRole("admin"), controller.create);
router.put("/:id", requireRole("admin"), controller.update);
router.patch("/:id/status", requireRole("admin"), controller.setStatus);
router.post("/:id/reset-password", requireRole("admin"), controller.resetPassword);

export default router;
