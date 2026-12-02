import TaskComment from "../../modules/task/task-comment.module";
import { USER_SUMMARY } from "../../modules/user/user.module";
import { notify } from "../notification/notification.service";
import { forbidden, notFound } from "../../shared/errors";
import { findVisibleTask, otherParticipants, taskLink } from "./task.service";
import type { Actor } from "../../middleware/auth.middleware";

export async function listComments(actor: Actor, taskId: string) {
  const task = await findVisibleTask(actor, taskId);
  return TaskComment.find({ taskId: task._id }).populate("author", USER_SUMMARY).sort({ createdAt: 1 });
}

export async function addComment(actor: Actor, taskId: string, body: string) {
  const task = await findVisibleTask(actor, taskId);
  const comment = await TaskComment.create({ taskId: task._id, author: actor.id, body });
  await notify(otherParticipants(actor, task), {
    type: "task.comment",
    message: `${actor.name} commented on "${task.title}": ${body.length > 80 ? `${body.slice(0, 80)}…` : body}`,
    link: taskLink(task._id),
  });
  await comment.populate("author", USER_SUMMARY);
  return comment;
}

export async function deleteComment(actor: Actor, taskId: string, commentId: string) {
  const task = await findVisibleTask(actor, taskId);
  const comment = await TaskComment.findOne({ _id: commentId, taskId: task._id });
  if (!comment) throw notFound("Comment");
  if (comment.author.toString() !== actor.id) throw forbidden("You can only delete your own comments");
  await comment.deleteOne();
}
