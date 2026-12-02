import jwt from "jsonwebtoken";
import { config } from "../config/env";

export interface TokenPayload {
  id: string;
  /** Must match the user's tokenVersion; bumping it logs out every session. */
  v: number;
}

function secret() {
  if (!config.jwtSecret) throw new Error("JWT_SECRET is not set");
  return config.jwtSecret;
}

export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, secret(), { expiresIn: config.sessionTtl, algorithm: "HS256" });
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, secret(), { algorithms: ["HS256"] });
  if (typeof payload === "string" || typeof payload.id !== "string") {
    throw new Error("Invalid token payload");
  }
  return { id: payload.id, v: typeof payload.v === "number" ? payload.v : 0 };
}
