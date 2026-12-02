import { Request, Response } from "express";
import { objectId, parse } from "../../shared/validation";
import { createUserSchema, listUsersQuerySchema, resetUserPasswordSchema, setStatusSchema, updateUserSchema } from "../../validations/user/user.validation";
import * as usersService from "../../services/user/user.service";

export async function list(req: Request, res: Response) {
  res.json(await usersService.listUsers(req.user!, parse(listUsersQuerySchema, req.query)));
}

export async function listManagers(_req: Request, res: Response) {
  res.json(await usersService.listActiveManagers());
}

export async function listMyTeam(req: Request, res: Response) {
  res.json(await usersService.listOwnTeam(req.user!));
}

export async function getOne(req: Request, res: Response) {
  res.json(await usersService.getUser(req.user!, parse(objectId, req.params.id)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await usersService.createUser(req.user!, parse(createUserSchema, req.body)));
}

export async function update(req: Request, res: Response) {
  res.json(await usersService.updateUser(req.user!, parse(objectId, req.params.id), parse(updateUserSchema, req.body)));
}

export async function setStatus(req: Request, res: Response) {
  res.json(await usersService.setUserStatus(req.user!, parse(objectId, req.params.id), parse(setStatusSchema, req.body)));
}

export async function resetPassword(req: Request, res: Response) {
  const { temporaryPassword } = parse(resetUserPasswordSchema, req.body);
  await usersService.resetUserPassword(req.user!, parse(objectId, req.params.id), temporaryPassword);
  res.json({ message: "Temporary password set. The user must change it at next sign-in." });
}

// ---------- Profile photos ----------

export async function getPhoto(req: Request, res: Response) {
  const photo = await usersService.getPhoto(parse(objectId, req.params.id));
  res.setHeader("Content-Type", photo.contentType);
  res.setHeader("Content-Length", String(photo.length));
  // The URL includes the file id, so a new photo gets a new URL and caching is safe.
  res.setHeader("Cache-Control", "private, max-age=604800, immutable");
  res.setHeader("Content-Disposition", "inline");
  const stream = photo.open();
  stream.on("error", () => (res.headersSent ? res.destroy() : res.status(404).end()));
  stream.pipe(res);
}

export async function setPhoto(req: Request, res: Response) {
  res.json(await usersService.setPhoto(req.user!, parse(objectId, req.params.id), req.file));
}

export async function removePhoto(req: Request, res: Response) {
  res.json(await usersService.removePhoto(req.user!, parse(objectId, req.params.id)));
}
