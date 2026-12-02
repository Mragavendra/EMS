import dotenv from "dotenv";

dotenv.config({ quiet: true });

function bool(value: string | undefined, fallback: boolean) {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const isProduction = process.env.NODE_ENV === "production";

export const config = {
  isProduction,
  isTest: process.env.NODE_ENV === "test",
  port: int(process.env.PORT, 4000),
  mongoUri: process.env.MONGODB_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  /** Public URL of the frontend, used in emails and for CORS. */
  frontendUrl: (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Extra comma-separated origins allowed to call the API directly (the frontend normally proxies). */
  corsOrigins: (process.env.FRONTEND_ORIGIN ?? process.env.FRONTEND_URL ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
  trustProxy: int(process.env.TRUST_PROXY, isProduction ? 1 : 0),
  cookie: {
    name: "mt_session",
    secure: bool(process.env.COOKIE_SECURE, isProduction),
    sameSite: (process.env.COOKIE_SAMESITE ?? "lax") as "lax" | "strict" | "none",
    maxAgeMs: 7 * 24 * 60 * 60 * 1000,
  },
  sessionTtl: "7d" as const,
  timezone: process.env.COMPANY_TIMEZONE ?? "Asia/Kolkata",
  /** Local time after which a check-in counts as late, HH:MM. */
  workStart: process.env.WORK_START ?? "09:30",
  /** Weekend days, 0 = Sunday … 6 = Saturday. */
  weekendDays: (process.env.WEEKEND_DAYS ?? "0,6").split(",").map((day) => Number(day.trim())),
  leaveAllowance: {
    casual: int(process.env.LEAVE_CASUAL_DAYS, 12),
    sick: int(process.env.LEAVE_SICK_DAYS, 10),
    earned: int(process.env.LEAVE_EARNED_DAYS, 15),
  },
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: int(process.env.SMTP_PORT, 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.MAIL_FROM ?? "EMS <no-reply@EMS.local>",
  },
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 5) * 1024 * 1024,
};

export function assertConfig() {
  if (!config.mongoUri) throw new Error("MONGODB_URI is not set");
  if (!config.jwtSecret) throw new Error("JWT_SECRET is not set");
  if (config.isProduction && config.jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters in production");
  }
}

/** Problems that don't stop the server but should be fixed before real use. */
export function configWarnings() {
  const warnings: string[] = [];
  if (config.isProduction && !config.smtp.host) {
    warnings.push("SMTP_HOST is not set: no emails (including password-reset links) will be sent");
  }
  return warnings;
}
