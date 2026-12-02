import mongoose, { Schema, Types } from "mongoose";

export type TaskStatus = "pending" | "in_progress" | "in_review" | "completed";
export type TaskPriority = "low" | "medium" | "high";
export const TASK_STATUSES: TaskStatus[] = ["pending", "in_progress", "in_review", "completed"];
/** Statuses an assignee may set; only the manager (or an admin) can complete a task. */
export const ASSIGNEE_STATUSES: TaskStatus[] = ["pending", "in_progress", "in_review"];
export const TASK_PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

export interface ITask {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** UTC midnight of the due date. */
  dueDate: Date;
  assignedBy: Types.ObjectId;
  assignedTo: Types.ObjectId;
  completedAt?: Date | null;
  submittedAt?: Date | null;
  dueReminderSentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TaskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 5000 },
    status: { type: String, enum: TASK_STATUSES, default: "pending" },
    priority: { type: String, enum: TASK_PRIORITIES, default: "medium" },
    dueDate: { type: Date, required: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", required: true },
    completedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    dueReminderSentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

TaskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
TaskSchema.index({ assignedBy: 1, createdAt: -1 });
TaskSchema.index({ title: "text", description: "text" });

export default mongoose.model<ITask>("Task", TaskSchema);
