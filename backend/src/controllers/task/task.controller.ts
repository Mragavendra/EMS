import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import {
  addCommentSchema, changeStatusSchema, createTaskSchema, listTasksQuerySchema, reviewTaskSchema, updateTaskSchema,
} from "../../validations/task/task.validation";
import * as tasksService from "../../services/task/task.service";
import * as commentsService from "../../services/task/task-comment.service";
import * as attachmentsService from "../../services/task/task-attachment.service";

const taskId = (req: Request) => parse(objectId, req.params.id);

// ---------- Tasks ----------

export async function list(req: Request, res: Response) {
  res.json(await tasksService.listTasks(req.user!, parse(listTasksQuerySchema, req.query)));
}

export async function summary(req: Request, res: Response) {
  res.json(await tasksService.taskSummary(tasksService.visibilityFilter(req.user!)));
}

export async function workload(req: Request, res: Response) {
  res.json(await tasksService.workload(req.user!));
}

export async function getOne(req: Request, res: Response) {
  res.json(await tasksService.getTask(req.user!, taskId(req)));
}

export async function create(req: Request, res: Response) {
  const input = parse(createTaskSchema, req.body);
  const created = await tasksService.createTasks(req.user!, input);
  // A single assignee returns the task; several return { items }.
  res.status(201).json(Array.isArray(input.assignedTo) ? { items: created } : created[0]);
}

export async function update(req: Request, res: Response) {
  res.json(await tasksService.updateTask(req.user!, taskId(req), parse(updateTaskSchema, req.body)));
}

export async function remove(req: Request, res: Response) {
  await tasksService.deleteTask(req.user!, taskId(req));
  res.status(204).end();
}

export async function changeStatus(req: Request, res: Response) {
  const { status } = parse(changeStatusSchema, req.body);
  res.json(await tasksService.changeStatus(req.user!, taskId(req), status));
}

export async function review(req: Request, res: Response) {
  res.json(await tasksService.reviewTask(req.user!, taskId(req), parse(reviewTaskSchema, req.body)));
}

export async function activity(req: Request, res: Response) {
  res.json(await tasksService.taskActivity(req.user!, taskId(req)));
}

// ---------- Comments ----------

export async function listComments(req: Request, res: Response) {
  res.json(await commentsService.listComments(req.user!, taskId(req)));
}

export async function addComment(req: Request, res: Response) {
  const { body } = parse(addCommentSchema, req.body);
  res.status(201).json(await commentsService.addComment(req.user!, taskId(req), body));
}

export async function deleteComment(req: Request, res: Response) {
  await commentsService.deleteComment(req.user!, taskId(req), parse(objectId, req.params.commentId));
  res.status(204).end();
}

// ---------- Attachments ----------

export async function listAttachments(req: Request, res: Response) {
  res.json(await attachmentsService.listAttachments(req.user!, taskId(req)));
}

export async function addAttachment(req: Request, res: Response) {
  res.status(201).json(await attachmentsService.addAttachment(req.user!, taskId(req), req.file));
}

export async function downloadAttachment(req: Request, res: Response) {
  const file = await attachmentsService.getAttachmentDownload(req.user!, taskId(req), parse(objectId, req.params.attachmentId));
  res.setHeader("Content-Type", file.contentType);
  res.setHeader("Content-Length", String(file.size));
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
  res.setHeader("Cache-Control", "private, no-store");
  const stream = file.open();
  stream.on("error", () => (res.headersSent ? res.destroy() : res.status(404).json({ message: "File not found" })));
  stream.pipe(res);
}

export async function deleteAttachment(req: Request, res: Response) {
  await attachmentsService.deleteAttachment(req.user!, taskId(req), parse(objectId, req.params.attachmentId));
  res.status(204).end();
}
