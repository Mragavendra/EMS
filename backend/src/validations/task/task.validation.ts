import { z } from "zod";
import { dateKey, objectId, pagination } from "../../shared/validation";
import { TASK_PRIORITIES, TASK_STATUSES } from "../../modules/task/task.module";

export const listTasksQuerySchema = pagination.extend({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assignedTo: objectId.optional(),
  q: z.string().trim().max(100).optional(),
  overdue: z.enum(["true", "false"]).optional(),
  dueFrom: dateKey.optional(),
  dueTo: dateKey.optional(),
  sort: z.enum(["-createdAt", "createdAt", "dueDate", "-dueDate", "-priority"]).default("-createdAt"),
});

const taskFields = z.object({
  title: z.string().trim().min(1, "is required").max(160),
  description: z.string().trim().max(5000).optional(),
  assignedTo: objectId,
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  dueDate: dateKey,
});

export const createTaskSchema = taskFields.extend({
  /** One id, or several to give each person their own copy of the task. */
  assignedTo: z.union([objectId, z.array(objectId).min(1).max(50)]),
});

export const updateTaskSchema = taskFields.partial().extend({ priority: z.enum(TASK_PRIORITIES).optional() });
export const changeStatusSchema = z.object({ status: z.enum(TASK_STATUSES) });
export const reviewTaskSchema = z.object({ decision: z.enum(["accept", "send_back"]), comment: z.string().trim().max(2000).optional() });
export const addCommentSchema = z.object({ body: z.string().trim().min(1, "is required").max(2000) });

export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ReviewTaskInput = z.infer<typeof reviewTaskSchema>;
