import { Types, HydratedDocument } from "mongoose";
import Task, { ASSIGNEE_STATUSES, ITask, TASK_PRIORITIES, TaskStatus } from "../../modules/task/task.module";
import TaskComment from "../../modules/task/task-comment.module";
import Attachment from "../../modules/task/attachment.module";
import User, { USER_SUMMARY } from "../../modules/user/user.module";
import { recordAudit, diff, entityHistory } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import { badRequest, conflict, forbidden, notFound } from "../../shared/errors";
import { escapeRegex, paginate } from "../../shared/validation";
import { addDays, companyDateKey, keyToUtcDate, startOfCompanyToday, utcDateToKey } from "../../shared/dates";
import { deleteFile } from "../../shared/file-storage";
import { logger } from "../../shared/logger";
import type { Actor } from "../../middleware/auth.middleware";
import type { CreateTaskInput, ListTasksQuery, ReviewTaskInput, UpdateTaskInput } from "../../validations/task/task.validation";

export type TaskDoc = HydratedDocument<ITask>;

export const TASK_POPULATE = [
  { path: "assignedBy", select: USER_SUMMARY },
  { path: "assignedTo", select: USER_SUMMARY },
];

const STATUS_TEXT: Record<TaskStatus, string> = {
  pending: "pending", in_progress: "in progress", in_review: "in review", completed: "completed",
};

export const taskLink = (id: Types.ObjectId | string) => `/tasks?open=${id}`;

// ---------- Access rules ----------

/** Tasks a person may see: all for admins, ones they created for managers, ones assigned to them for employees. */
export function visibilityFilter(actor: Actor): Record<string, unknown> {
  if (actor.role === "admin") return {};
  if (actor.role === "manager") return { assignedBy: new Types.ObjectId(actor.id) };
  return { assignedTo: new Types.ObjectId(actor.id) };
}

/** Loads a task the actor is allowed to see, or 404s (never revealing that it exists). */
export async function findVisibleTask(actor: Actor, id: string) {
  const task = await Task.findOne({ _id: id, ...visibilityFilter(actor) });
  if (!task) throw notFound("Task");
  return task;
}

export function isCreator(actor: Actor, task: TaskDoc) {
  return actor.role === "manager" && task.assignedBy.toString() === actor.id;
}

export function isAssignee(actor: Actor, task: TaskDoc) {
  return task.assignedTo.toString() === actor.id;
}

/** The creating manager, or any admin, can edit, reassign and delete a task. */
export function canManage(actor: Actor, task: TaskDoc) {
  return actor.role === "admin" || isCreator(actor, task);
}

/** Everyone on the task except the person acting, for notifications. */
export function otherParticipants(actor: Actor, task: TaskDoc) {
  return [task.assignedBy, task.assignedTo].filter((id) => id.toString() !== actor.id);
}

async function requireTeamEmployee(employeeId: string, managerId: string) {
  const employee = await User.findOne({ _id: employeeId, role: "employee", managerId, isActive: true });
  if (!employee) throw badRequest("Assignee must be an active employee on your team");
  return employee;
}

/** Any active employee with a manager (admins can assign across teams). */
async function requireAnyEmployee(employeeId: string) {
  const employee = await User.findOne({ _id: employeeId, role: "employee", isActive: true, managerId: { $ne: null } });
  if (!employee) throw badRequest("Assignee must be an active employee with a manager");
  return employee;
}

function requireNotPast(key: string) {
  if (key < companyDateKey()) throw badRequest("dueDate can't be in the past");
}

// ---------- Read ----------

export async function listTasks(actor: Actor, query: ListTasksQuery) {
  const filter: Record<string, unknown> = { ...visibilityFilter(actor) };
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.assignedTo && actor.role !== "employee") filter.assignedTo = new Types.ObjectId(query.assignedTo);
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [{ title: pattern }, { description: pattern }];
  }
  const due: Record<string, Date> = {};
  if (query.dueFrom) due.$gte = keyToUtcDate(query.dueFrom);
  if (query.dueTo) due.$lte = keyToUtcDate(query.dueTo);
  if (query.overdue === "true") {
    due.$lt = startOfCompanyToday();
    if (!query.status) filter.status = { $ne: "completed" };
  }
  if (Object.keys(due).length) filter.dueDate = due;

  const skip = (query.page - 1) * query.limit;
  let items: unknown[];
  if (query.sort === "-priority") {
    // Priority is stored as text, so rank it for sorting.
    const ids = await Task.aggregate<{ _id: Types.ObjectId }>([
      { $match: filter },
      { $addFields: { priorityRank: { $indexOfArray: [TASK_PRIORITIES, "$priority"] } } },
      { $sort: { priorityRank: -1, dueDate: 1 } },
      { $skip: skip },
      { $limit: query.limit },
      { $project: { _id: 1 } },
    ]);
    const docs = await Task.find({ _id: { $in: ids.map((row) => row._id) } }).populate(TASK_POPULATE);
    const byId = new Map(docs.map((doc) => [doc.id as string, doc]));
    items = ids.map((row) => byId.get(row._id.toString())).filter(Boolean);
  } else {
    const sort: Record<string, 1 | -1> = {
      "-createdAt": { createdAt: -1 },
      createdAt: { createdAt: 1 },
      dueDate: { dueDate: 1, createdAt: -1 },
      "-dueDate": { dueDate: -1, createdAt: -1 },
    }[query.sort] as Record<string, 1 | -1>;
    items = await Task.find(filter).populate(TASK_POPULATE).sort(sort).skip(skip).limit(query.limit);
  }
  const total = await Task.countDocuments(filter);
  return paginate(items, total, query.page, query.limit);
}

/** Counts by status, plus overdue and due today, for any task filter. */
export async function taskSummary(filter: Record<string, unknown>) {
  const today = startOfCompanyToday();
  const [byStatus, overdue, dueToday] = await Promise.all([
    Task.aggregate<{ _id: string; count: number }>([{ $match: filter }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Task.countDocuments({ ...filter, status: { $ne: "completed" }, dueDate: { $lt: today } }),
    Task.countDocuments({ ...filter, status: { $ne: "completed" }, dueDate: today }),
  ]);
  const counts = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));
  const pending = counts.pending ?? 0;
  const inProgress = counts.in_progress ?? 0;
  const inReview = counts.in_review ?? 0;
  const completed = counts.completed ?? 0;
  return { total: pending + inProgress + inReview + completed, pending, inProgress, inReview, completed, overdue, dueToday };
}

/** Open and overdue task counts per assignable employee (manager: own team, admin: everyone). */
export async function workload(actor: Actor) {
  const people = await User.find({ role: "employee", isActive: true, ...(actor.role === "manager" ? { managerId: actor.id } : {}) }).select("_id");
  const ids = people.map((person) => person._id);
  const rows = await Task.aggregate<{ _id: Types.ObjectId; open: number; overdue: number; inReview: number }>([
    { $match: { assignedTo: { $in: ids }, status: { $ne: "completed" } } },
    {
      $group: {
        _id: "$assignedTo",
        open: { $sum: 1 },
        inReview: { $sum: { $cond: [{ $eq: ["$status", "in_review"] }, 1, 0] } },
        overdue: { $sum: { $cond: [{ $lt: ["$dueDate", startOfCompanyToday()] }, 1, 0] } },
      },
    },
  ]);
  const byId = new Map(rows.map((row) => [row._id.toString(), row]));
  return ids.map((id) => {
    const row = byId.get(id.toString());
    return { userId: id, open: row?.open ?? 0, overdue: row?.overdue ?? 0, inReview: row?.inReview ?? 0 };
  });
}

export async function getTask(actor: Actor, id: string) {
  const task = await findVisibleTask(actor, id);
  await task.populate(TASK_POPULATE);
  return task;
}

export async function taskActivity(actor: Actor, id: string) {
  const task = await findVisibleTask(actor, id);
  return entityHistory("task", task._id);
}

// ---------- Create / edit / delete ----------

/** Managers create tasks for their own team; several assignees each get their own copy. */
export async function createTasks(actor: Actor, input: CreateTaskInput) {
  requireNotPast(input.dueDate);
  const ids = [...new Set(Array.isArray(input.assignedTo) ? input.assignedTo : [input.assignedTo])];
  // Check everyone first so nothing is created if any assignee is invalid.
  const employees = [];
  for (const id of ids) employees.push(await requireTeamEmployee(id, actor.id));

  const created = [];
  for (const employee of employees) {
    const task = await Task.create({ ...input, assignedTo: employee._id, assignedBy: actor.id, dueDate: keyToUtcDate(input.dueDate) });
    await recordAudit({ actor: actor.id, action: "task.created", entityType: "task", entityId: task._id, summary: `Created task "${task.title}" for ${employee.name}` });
    await notify(employee._id, {
      type: "task.assigned",
      message: `${actor.name} assigned you "${task.title}" (due ${input.dueDate}).`,
      link: taskLink(task._id),
      emailSubject: `New task: ${task.title}`,
    });
    await task.populate(TASK_POPULATE);
    created.push(task);
  }
  return created;
}

export async function updateTask(actor: Actor, id: string, input: UpdateTaskInput) {
  const task = await findVisibleTask(actor, id);
  if (!canManage(actor, task)) throw notFound("Task");
  const before = task.toObject();

  if (input.title !== undefined) task.title = input.title;
  if (input.description !== undefined) task.description = input.description;
  if (input.priority !== undefined) task.priority = input.priority;
  if (input.dueDate !== undefined && input.dueDate !== utcDateToKey(task.dueDate)) {
    requireNotPast(input.dueDate);
    task.dueDate = keyToUtcDate(input.dueDate);
    task.dueReminderSentAt = null;
  }
  let newAssignee = null;
  if (input.assignedTo !== undefined && input.assignedTo !== task.assignedTo.toString()) {
    newAssignee = actor.role === "admin" ? await requireAnyEmployee(input.assignedTo) : await requireTeamEmployee(input.assignedTo, actor.id);
    task.assignedTo = newAssignee._id;
    // A task reassigned by an admin belongs to the new assignee's manager.
    if (actor.role === "admin") task.assignedBy = newAssignee.managerId!;
  }
  await task.save();

  const changes = diff(before, task.toObject(), ["title", "description", "priority", "dueDate", "assignedTo", "assignedBy"]);
  if (Object.keys(changes).length) {
    await recordAudit({ actor: actor.id, action: "task.updated", entityType: "task", entityId: task._id, summary: `Updated ${Object.keys(changes).join(", ")}`, details: changes });
  }
  if (newAssignee) {
    await notify(newAssignee._id, { type: "task.assigned", message: `${actor.name} assigned you "${task.title}".`, link: taskLink(task._id), emailSubject: `New task: ${task.title}` });
  } else if (Object.keys(changes).length) {
    await notify(otherParticipants(actor, task), { type: "task.updated", message: `"${task.title}" was updated by ${actor.name}.`, link: taskLink(task._id) });
  }
  await task.populate(TASK_POPULATE);
  return task;
}

/** Deletes a task with its comments and files. */
export async function deleteTask(actor: Actor, id: string) {
  const task = await findVisibleTask(actor, id);
  if (!canManage(actor, task)) throw notFound("Task");
  const attachments = await Attachment.find({ taskId: task._id });
  await Promise.all(attachments.map((attachment) => deleteFile(attachment.fileId)));
  await Promise.all([Attachment.deleteMany({ taskId: task._id }), TaskComment.deleteMany({ taskId: task._id }), task.deleteOne()]);
  await recordAudit({ actor: actor.id, action: "task.deleted", entityType: "task", entityId: task._id, summary: `Deleted task "${task.title}"` });
  await notify(otherParticipants(actor, task), { type: "task.deleted", message: `"${task.title}" was removed by ${actor.name}.` });
}

/** Moves a team's open tasks to a new manager (used when people change managers). */
export async function handOverOpenTasks(fromManagerId: Types.ObjectId, toManagerId: Types.ObjectId, employeeIds: Types.ObjectId[]) {
  if (fromManagerId.equals(toManagerId) || !employeeIds.length) return;
  await Task.updateMany(
    { assignedBy: fromManagerId, assignedTo: { $in: employeeIds }, status: { $ne: "completed" } },
    { assignedBy: toManagerId },
  );
}

// ---------- Status and review ----------

function applyStatus(task: TaskDoc, status: TaskStatus) {
  task.status = status;
  task.completedAt = status === "completed" ? new Date() : null;
  task.submittedAt = status === "in_review" ? new Date() : status === "completed" ? task.submittedAt : null;
}

async function recordStatusChange(actor: Actor, task: TaskDoc, from: TaskStatus, note?: string) {
  await recordAudit({
    actor: actor.id, action: "task.status_changed", entityType: "task", entityId: task._id,
    summary: `Changed status from ${STATUS_TEXT[from]} to ${STATUS_TEXT[task.status]}${note ? `: ${note}` : ""}`,
    details: { status: { from, to: task.status } },
  });
}

/**
 * Assignees move work through pending → in progress → in review; only the
 * manager (or an admin) completes it, usually through review.
 */
export async function changeStatus(actor: Actor, id: string, status: TaskStatus) {
  const task = await findVisibleTask(actor, id);
  const manages = canManage(actor, task);
  if (!isAssignee(actor, task) && !manages) throw forbidden("You can't change the status of this task");
  if (!manages) {
    if (!ASSIGNEE_STATUSES.includes(status)) throw forbidden("Submit the task for review; your manager marks it completed");
    if (task.status === "completed") throw forbidden("This task is completed. Ask your manager to reopen it.");
  }
  if (status !== task.status) {
    const from = task.status;
    applyStatus(task, status);
    await task.save();
    await recordStatusChange(actor, task, from);
    await notify(otherParticipants(actor, task), {
      type: status === "in_review" ? "task.review_requested" : "task.status",
      message: status === "in_review"
        ? `${actor.name} submitted "${task.title}" for your review.`
        : `${actor.name} moved "${task.title}" to ${STATUS_TEXT[status]}.`,
      link: taskLink(task._id),
      ...(status === "in_review" ? { emailSubject: `Review requested: ${task.title}` } : {}),
    });
  }
  await task.populate(TASK_POPULATE);
  return task;
}

/** The manager accepts submitted work, or sends it back with a reason. */
export async function reviewTask(actor: Actor, id: string, input: ReviewTaskInput) {
  const task = await findVisibleTask(actor, id);
  if (!canManage(actor, task)) throw notFound("Task");
  if (task.status !== "in_review") throw conflict("This task isn't waiting for review");
  if (input.decision === "send_back" && !input.comment) throw badRequest("comment: say what needs to change");

  const from = task.status;
  applyStatus(task, input.decision === "accept" ? "completed" : "in_progress");
  await task.save();
  if (input.comment) await TaskComment.create({ taskId: task._id, author: actor.id, body: input.comment });
  await recordStatusChange(actor, task, from, input.decision === "accept" ? "accepted" : `sent back – ${input.comment}`);
  await notify(otherParticipants(actor, task), {
    type: input.decision === "accept" ? "task.accepted" : "task.sent_back",
    message: input.decision === "accept" ? `${actor.name} accepted "${task.title}". Nice work!` : `${actor.name} sent "${task.title}" back: ${input.comment}`,
    link: taskLink(task._id),
  });
  await task.populate(TASK_POPULATE);
  return task;
}

// ---------- Background job ----------

/** Reminds assignees once about open tasks due today or tomorrow. */
export async function sendDueReminders() {
  const today = companyDateKey();
  const tasks = await Task.find({
    status: { $ne: "completed" },
    dueReminderSentAt: null,
    dueDate: { $gte: keyToUtcDate(today), $lte: keyToUtcDate(addDays(today, 1)) },
  }).select("title dueDate assignedTo");

  for (const task of tasks) {
    const when = task.dueDate.getTime() === keyToUtcDate(today).getTime() ? "today" : "tomorrow";
    await notify(task.assignedTo, {
      type: "task.due_soon",
      message: `"${task.title}" is due ${when}.`,
      link: taskLink(task._id),
      emailSubject: `Reminder: "${task.title}" is due ${when}`,
    });
    await Task.updateOne({ _id: task._id }, { dueReminderSentAt: new Date() });
  }
  if (tasks.length) logger.info({ count: tasks.length }, "Sent due-date reminders");
}
