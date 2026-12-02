import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";
import { attachmentUpload } from "../../middleware/upload";
import * as controller from "../../controllers/task/task.controller";

/** /api/tasks — who sees what is decided in services/task/task.service.ts (visibilityFilter) */
const router = Router();
router.use(requireAuth);

// Lists and counts
router.get("/", controller.list);
router.get("/summary", controller.summary);
router.get("/workload", requireRole("manager", "admin"), controller.workload);

// One task
router.get("/:id", controller.getOne);
router.post("/", requireRole("manager"), controller.create);
router.put("/:id", requireRole("manager", "admin"), controller.update);
router.delete("/:id", requireRole("manager", "admin"), controller.remove);
router.patch("/:id/status", controller.changeStatus);
router.patch("/:id/review", requireRole("manager", "admin"), controller.review);
router.get("/:id/activity", controller.activity);

// Comments
router.get("/:id/comments", controller.listComments);
router.post("/:id/comments", controller.addComment);
router.delete("/:id/comments/:commentId", controller.deleteComment);

// Attachments
router.get("/:id/attachments", controller.listAttachments);
router.post("/:id/attachments", attachmentUpload, controller.addAttachment);
router.get("/:id/attachments/:attachmentId/download", controller.downloadAttachment);
router.delete("/:id/attachments/:attachmentId", controller.deleteAttachment);

export default router;
