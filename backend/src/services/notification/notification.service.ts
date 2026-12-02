import { Types } from "mongoose";
import Notification from "../../modules/notification/notification.module";
import User from "../../modules/user/user.module";
import { config } from "../../config/env";
import { notFound } from "../../shared/errors";
import { sendMail } from "../../shared/mailer";
import { logger } from "../../shared/logger";
import type { Actor } from "../../middleware/auth.middleware";
import type { NotificationQuery } from "../../validations/notification/notification.validation";

interface NotifyOptions {
  type: string;
  message: string;
  /** Frontend path, e.g. "/tasks?open=<id>". */
  link?: string;
  /** Also send an email with this subject. */
  emailSubject?: string;
}

type Recipient = string | Types.ObjectId;

/** Creates in-app notifications (and optionally emails) for active recipients. Never throws. */
export async function notify(recipients: Recipient | Recipient[], options: NotifyOptions) {
  const ids = [...new Set((Array.isArray(recipients) ? recipients : [recipients]).map(String))];
  if (!ids.length) return;
  try {
    const users = await User.find({ _id: { $in: ids }, isActive: true }).select("email name");
    await Notification.insertMany(
      users.map((user) => ({ userId: user._id, type: options.type, message: options.message, link: options.link })),
    );
    if (options.emailSubject) {
      const url = options.link ? `${config.frontendUrl}${options.link}` : config.frontendUrl;
      // Not awaited: a slow mail server must not hold up the request. sendMail logs its own failures.
      for (const user of users) {
        void sendMail({ to: user.email, subject: options.emailSubject, text: `Hi ${user.name},\n\n${options.message}\n\nOpen EMS: ${url}\n` });
      }
    }
  } catch (error) {
    logger.error({ err: error, type: options.type }, "Failed to send notification");
  }
}

export async function listForUser(actor: Actor, query: NotificationQuery) {
  const filter = { userId: actor.id, ...(query.unread === "true" ? { read: false } : {}) };
  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(query.limit),
    Notification.countDocuments({ userId: actor.id, read: false }),
  ]);
  return { items, unreadCount };
}

export async function markRead(actor: Actor, id: string) {
  const notification = await Notification.findOneAndUpdate({ _id: id, userId: actor.id }, { read: true }, { returnDocument: "after" });
  if (!notification) throw notFound("Notification");
  return notification;
}

export async function markAllRead(actor: Actor) {
  await Notification.updateMany({ userId: actor.id, read: false }, { read: true });
}
