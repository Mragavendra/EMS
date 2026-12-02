import { z } from "zod";

export const notificationQuerySchema = z.object({
  unread: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
