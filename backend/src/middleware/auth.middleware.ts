import { Request, Response, NextFunction, CookieOptions } from "express";
import { Types } from "mongoose";
import { config } from "../config/env";
import { signToken, verifyToken } from "../shared/jwt";
import User, { UserDoc, UserRole } from "../modules/user/user.module";

/** The signed-in user, attached to every authenticated request as `req.user`. */
export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  managerId: string | null;
}

/** The person performing an action, as passed from controllers to services. */
export type Actor = AuthUser;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Header the frontend sends on every request; required for cookie-authenticated writes (CSRF defence). */
export const CSRF_HEADER = "x-requested-with";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: "/",
  };
}

/** Issues a session token and sets it as an httpOnly cookie. Returns the token for API clients. */
export function startSession(res: Response, user: UserDoc) {
  const token = signToken({ id: user.id, v: user.tokenVersion ?? 0 });
  res.cookie(config.cookie.name, token, { ...cookieOptions(), maxAge: config.cookie.maxAgeMs });
  return token;
}

export function endSession(res: Response) {
  res.clearCookie(config.cookie.name, cookieOptions());
}

function readToken(req: Request): { token: string; viaCookie: boolean } | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return { token: header.slice(7), viaCookie: false };
  const cookie = req.cookies?.[config.cookie.name];
  if (typeof cookie === "string" && cookie) return { token: cookie, viaCookie: true };
  return null;
}

/**
 * Authenticates the request from the session cookie or a Bearer token, and
 * re-checks the account on every request so deactivation, role changes and
 * "log out everywhere" take effect immediately.
 */
export function authenticate(options: { allowPendingPasswordChange?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const found = readToken(req);
    if (!found) return res.status(401).json({ message: "Not authenticated" });

    let payload;
    try {
      payload = verifyToken(found.token);
    } catch {
      return res.status(401).json({ message: "Your session has expired. Please sign in again." });
    }
    if (!Types.ObjectId.isValid(payload.id)) return res.status(401).json({ message: "Not authenticated" });

    const user = await User.findById(payload.id);
    if (!user || !user.isActive || (user.tokenVersion ?? 0) !== payload.v) {
      return res.status(401).json({ message: "Your session has expired. Please sign in again." });
    }

    if (found.viaCookie && !SAFE_METHODS.has(req.method) && !req.get(CSRF_HEADER)) {
      return res.status(403).json({ message: "Missing request header" });
    }

    if (user.mustChangePassword && !options.allowPendingPasswordChange) {
      return res.status(403).json({
        message: "You must change your password before continuing.",
        code: "PASSWORD_CHANGE_REQUIRED",
      });
    }

    req.user = {
      id: user.id,
      role: user.role,
      name: user.name,
      managerId: user.managerId ? user.managerId.toString() : null,
    };
    next();
  };
}

export const requireAuth = authenticate();

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You don't have permission to do that" });
    }
    next();
  };
}
