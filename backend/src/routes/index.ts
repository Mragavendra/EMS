import { Express } from "express";
import type { Limiters } from "../middleware/rate-limit";
import authRoutes from "./auth/auth.routes";
import userRoutes from "./user/user.routes";
import departmentRoutes from "./department/department.routes";
import taskRoutes from "./task/task.routes";
import attendanceRoutes from "./attendance/attendance.routes";
import leaveRoutes from "./leave/leave.routes";
import holidayRoutes from "./holiday/holiday.routes";
import notificationRoutes from "./notification/notification.routes";
import reportRoutes from "./report/report.routes";
import auditRoutes from "./audit/audit.routes";
import dashboardRoutes from "./dashboard/dashboard.routes";
import settingsRoutes from "./settings/settings.routes";

/** Every API module and the URL prefix it lives under. */
export function registerRoutes(app: Express, limiters: Limiters) {
  app.use("/api/auth", authRoutes(limiters));
  app.use("/api/users", userRoutes);
  app.use("/api/departments", departmentRoutes);
  app.use("/api/tasks", taskRoutes);
  app.use("/api/attendance", attendanceRoutes);
  app.use("/api/leave", leaveRoutes);
  app.use("/api/holidays", holidayRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/reports", reportRoutes);
  app.use("/api/audit", auditRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/settings", settingsRoutes);
}
