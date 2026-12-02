import { Request, Response } from "express";
import { parse } from "../../shared/validation";
import { endSession, startSession } from "../../middleware/auth.middleware";
import { toProfile } from "../../services/user/user.service";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, resetPasswordSchema, updateProfileSchema } from "../../validations/auth/auth.validation";
import * as authService from "../../services/auth/auth.service";

export function register(_req: Request, res: Response) {
  res.status(403).json({ message: "Public registration is disabled. Contact your administrator." });
}

export async function login(req: Request, res: Response) {
  const user = await authService.login(parse(loginSchema, req.body));
  const token = startSession(res, user);
  // The token is also returned for API clients such as Postman; browsers use the cookie.
  res.json({ token, user: await toProfile(user) });
}

export function logout(_req: Request, res: Response) {
  endSession(res);
  res.status(204).end();
}

export async function logoutEverywhere(req: Request, res: Response) {
  await authService.logoutEverywhere(req.user!);
  endSession(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  res.json(await toProfile(await authService.currentUser(req.user!)));
}

export async function updateMe(req: Request, res: Response) {
  const user = await authService.updateOwnProfile(req.user!, parse(updateProfileSchema, req.body));
  res.json(await toProfile(user));
}

export async function changePassword(req: Request, res: Response) {
  const user = await authService.changePassword(req.user!, parse(changePasswordSchema, req.body));
  startSession(res, user);
  res.json(await toProfile(user));
}

export async function forgotPassword(req: Request, res: Response) {
  await authService.requestPasswordReset(parse(forgotPasswordSchema, req.body).email);
  res.json({ message: "If an account exists for that email, a reset link has been sent." });
}

export async function resetPassword(req: Request, res: Response) {
  await authService.resetPassword(parse(resetPasswordSchema, req.body));
  res.json({ message: "Your password has been reset. You can now sign in." });
}
