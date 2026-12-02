import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

const common = {
  standardHeaders: "draft-8" as const,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please wait a few minutes and try again." },
};

function ip(req: Request) {
  return ipKeyGenerator(req.ip ?? "unknown");
}

function emailOf(req: Request) {
  const value = (req.body as { email?: unknown } | undefined)?.email;
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function createLimiters(enabled: boolean) {
  const skip = () => !enabled;
  return {
    /** Failed sign-ins per IP + email: slows password guessing against one account. */
    loginPerAccount: rateLimit({
      ...common,
      skip,
      windowMs: 15 * 60 * 1000,
      limit: 10,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `${ip(req)}|${emailOf(req)}`,
    }),
    /** All sign-in attempts per IP: slows guessing across many accounts. */
    loginPerIp: rateLimit({ ...common, skip, windowMs: 15 * 60 * 1000, limit: 100, keyGenerator: ip }),
    /** Password-reset emails per IP. */
    passwordReset: rateLimit({ ...common, skip, windowMs: 60 * 60 * 1000, limit: 10, keyGenerator: ip }),
    /** General API ceiling per IP. */
    api: rateLimit({ ...common, skip, windowMs: 60 * 1000, limit: 600, keyGenerator: ip }),
  };
}

export type Limiters = ReturnType<typeof createLimiters>;
