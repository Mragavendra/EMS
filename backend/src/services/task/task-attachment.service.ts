import Attachment from "../../modules/task/attachment.module";
import { recordAudit } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import { badRequest, forbidden, notFound } from "../../shared/errors";
import { deleteFile, openFile, storeFile } from "../../shared/file-storage";
import { findVisibleTask, isCreator, otherParticipants, taskLink } from "./task.service";
import type { Actor } from "../../middleware/auth.middleware";

const MAX_FILES_PER_TASK = 20;

export async function listAttachments(actor: Actor, taskId: string) {
  const task = await findVisibleTask(actor, taskId);
  return Attachment.find({ taskId: task._id }).populate("uploadedBy", "name").sort({ createdAt: -1 });
}

/** The task's manager or assignee can attach files (stored in GridFS). */
export async function addAttachment(actor: Actor, taskId: string, file: Express.Multer.File | undefined) {
  const task = await findVisibleTask(actor, taskId);
  if (actor.role === "admin") throw forbidden("Only the task's manager or assignee can add files");
  if (!file) throw badRequest('Attach a file in the "file" field');
  if ((await Attachment.countDocuments({ taskId: task._id })) >= MAX_FILES_PER_TASK) {
    throw badRequest(`A task can have at most ${MAX_FILES_PER_TASK} files`);
  }

  const filename = file.originalname.replace(/[\r\n"\\/]/g, "_").slice(0, 255) || "file";
  const fileId = await storeFile(file.buffer, filename, file.mimetype);
  const attachment = await Attachment.create({
    taskId: task._id,
    fileId,
    filename,
    contentType: file.mimetype || "application/octet-stream",
    size: file.size,
    uploadedBy: actor.id,
  });
  await recordAudit({ actor: actor.id, action: "task.file_added", entityType: "task", entityId: task._id, summary: `Attached ${filename}` });
  await notify(otherParticipants(actor, task), { type: "task.file", message: `${actor.name} attached ${filename} to "${task.title}".`, link: taskLink(task._id) });
  await attachment.populate("uploadedBy", "name");
  return attachment;
}

/** Everything needed to stream a file download. */
export async function getAttachmentDownload(actor: Actor, taskId: string, attachmentId: string) {
  const task = await findVisibleTask(actor, taskId);
  const attachment = await Attachment.findOne({ _id: attachmentId, taskId: task._id });
  if (!attachment) throw notFound("File");
  return {
    filename: attachment.filename,
    contentType: attachment.contentType || "application/octet-stream",
    size: attachment.size,
    open: () => openFile(attachment.fileId),
  };
}

/** The uploader or the task's manager can remove a file. */
export async function deleteAttachment(actor: Actor, taskId: string, attachmentId: string) {
  const task = await findVisibleTask(actor, taskId);
  const attachment = await Attachment.findOne({ _id: attachmentId, taskId: task._id });
  if (!attachment) throw notFound("File");
  if (attachment.uploadedBy.toString() !== actor.id && !isCreator(actor, task)) {
    throw forbidden("Only the uploader or the task's manager can remove this file");
  }
  await deleteFile(attachment.fileId);
  await attachment.deleteOne();
  await recordAudit({ actor: actor.id, action: "task.file_removed", entityType: "task", entityId: task._id, summary: `Removed ${attachment.filename}` });
}
