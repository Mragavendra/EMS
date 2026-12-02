import mongoose, { Types } from "mongoose";
import User, { UserDoc } from "../../modules/user/user.module";
import Department from "../../modules/department/department.module";
import { requireActiveDepartment } from "../department/department.service";
import { handOverOpenTasks } from "../task/task.service";
import { recordAudit, diff } from "../audit/audit.service";
import { notify } from "../notification/notification.service";
import { badRequest, conflict, forbidden, notFound } from "../../shared/errors";
import { escapeRegex, paginate } from "../../shared/validation";
import { deleteFile, openFile, sniffImage, storeFile } from "../../shared/file-storage";
import type { Actor } from "../../middleware/auth.middleware";
import type { CreateUserInput, ListUsersQuery, SetStatusInput, UpdateUserInput } from "../../validations/user/user.validation";

/** References shown alongside a person: their manager and department. */
const POPULATE = [
  { path: "managerId", select: "name email employeeCode" },
  { path: "departmentId", model: Department, select: "name" },
];

/** The JSON shape returned for a person (no password or token fields). */
export async function toProfile(user: UserDoc) {
  await user.populate(POPULATE);
  return user.toJSON();
}

// ---------- Rules ----------

async function requireActiveManager(id: string, notSelfId?: string) {
  if (notSelfId && id === notSelfId) throw badRequest("A manager can't be assigned to themselves");
  const manager = await User.findOne({ _id: id, role: "manager", isActive: true });
  if (!manager) throw badRequest("Manager not found or inactive");
  return manager;
}

/** Keeps at least one active admin so nobody gets locked out of the system. */
async function requireAnotherAdmin(userId: Types.ObjectId) {
  if (!(await User.exists({ role: "admin", isActive: true, _id: { $ne: userId } }))) {
    throw badRequest("This is the only active administrator. Make someone else an admin first.");
  }
}

export function teamSize(managerId: Types.ObjectId | string) {
  return User.countDocuments({ managerId, role: "employee" });
}

/** Ids of a manager's active employees. */
export async function activeTeamIds(managerId: Types.ObjectId | string) {
  return (await User.find({ managerId, role: "employee", isActive: true }).select("_id")).map((u) => u._id);
}

/**
 * Moves every employee of one manager to another, together with the open
 * tasks the old manager had assigned to them.
 */
async function reassignTeam(fromManagerId: Types.ObjectId, toManager: UserDoc) {
  const ids = (await User.find({ managerId: fromManagerId, role: "employee" }).select("_id")).map((u) => u._id);
  if (!ids.length) return 0;
  await User.updateMany({ _id: { $in: ids } }, { managerId: toManager._id });
  await handOverOpenTasks(fromManagerId, toManager._id, ids);
  await notify(ids, { type: "team.reassigned", message: `You now report to ${toManager.name}.`, link: "/profile" });
  await notify(toManager._id, { type: "team.reassigned", message: `${ids.length} employee(s) have been moved to your team.`, link: "/employees" });
  return ids.length;
}

async function requireTeamMove(user: UserDoc, reassignToManagerId: string | undefined) {
  if (!reassignToManagerId) {
    throw badRequest("This manager still has employees. Choose a manager to move their team to (reassignToManagerId).");
  }
  return reassignTeam(user._id, await requireActiveManager(reassignToManagerId, user.id));
}

// ---------- Read ----------

/** The directory: admins see everyone, managers see their own team. */
export async function listUsers(actor: Actor, query: ListUsersQuery) {
  const filter: Record<string, unknown> = {};
  if (actor.role === "manager") {
    filter.managerId = actor.id;
    filter.role = "employee";
  } else {
    if (query.role) filter.role = query.role;
    if (query.managerId) filter.managerId = query.managerId;
  }
  if (query.departmentId) filter.departmentId = query.departmentId;
  if (query.status !== "all") filter.isActive = query.status === "active";
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), "i");
    filter.$or = [{ name: pattern }, { email: pattern }, { employeeCode: pattern }, { designation: pattern }];
  }
  const sort: Record<string, 1 | -1> =
    query.sort === "-createdAt" ? { createdAt: -1 } : query.sort === "employeeCode" ? { employeeCode: 1 } : { name: 1 };
  const [items, total] = await Promise.all([
    User.find(filter).populate(POPULATE).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit),
    User.countDocuments(filter),
  ]);
  return paginate(items, total, query.page, query.limit);
}

export function listActiveManagers() {
  return User.find({ role: "manager", isActive: true }).select("name email employeeCode").sort({ name: 1 });
}

export function listOwnTeam(actor: Actor) {
  return User.find({ role: "employee", managerId: actor.id, isActive: true }).populate(POPULATE).sort({ name: 1 });
}

/** One person: admins see anyone, managers their own employees, everyone themselves. */
export async function getUser(actor: Actor, id: string) {
  const user = await User.findById(id).populate(POPULATE);
  if (!user) throw notFound("User");
  const managesThem = (user.managerId as unknown as UserDoc | null)?._id.toString() === actor.id;
  if (actor.role !== "admin" && id !== actor.id && !(actor.role === "manager" && managesThem)) throw notFound("User");
  return { ...user.toJSON(), teamSize: user.role === "manager" ? await teamSize(user._id) : undefined };
}

// ---------- Write (admin) ----------

export async function createUser(actor: Actor, input: CreateUserInput) {
  if (await User.exists({ email: input.email })) throw conflict("A user with this email already exists");
  let managerId: Types.ObjectId | null = null;
  if (input.role === "employee") {
    if (!input.managerId) throw badRequest("managerId: employees must be assigned to a manager");
    managerId = (await requireActiveManager(input.managerId))._id;
  }

  const user = await User.create({
    name: input.name,
    email: input.email,
    role: input.role,
    password: input.temporaryPassword,
    mustChangePassword: true,
    managerId,
    departmentId: await requireActiveDepartment(input.departmentId),
    designation: input.designation,
    phone: input.phone,
    joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
  });
  await recordAudit({ actor: actor.id, action: "user.created", entityType: "user", entityId: user._id, summary: `Created ${user.role} ${user.name} (${user.employeeCode})` });
  await notify(user._id, {
    type: "account.created",
    message: "Your EMS account has been created. Your administrator will share your temporary password; you'll be asked to change it when you first sign in.",
    emailSubject: "Your EMS account is ready",
  });
  if (managerId) await notify(managerId, { type: "team.joined", message: `${user.name} has joined your team.`, link: "/employees" });
  await user.populate(POPULATE);
  return user;
}

export async function updateUser(actor: Actor, id: string, input: UpdateUserInput) {
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (id === actor.id && input.role && input.role !== user.role) throw badRequest("You can't change your own role");
  if (user.role === "admin" && input.role && input.role !== "admin") await requireAnotherAdmin(user._id);
  const before = user.toObject();

  if (input.email && input.email !== user.email) {
    if (await User.exists({ email: input.email, _id: { $ne: user._id } })) throw conflict("A user with this email already exists");
    user.email = input.email;
  }
  if (input.name !== undefined) user.name = input.name;
  if (input.designation !== undefined) user.designation = input.designation;
  if (input.phone !== undefined) user.phone = input.phone;
  if (input.joiningDate !== undefined) user.joiningDate = input.joiningDate ? new Date(input.joiningDate) : null;
  if (input.departmentId !== undefined) user.departmentId = await requireActiveDepartment(input.departmentId);

  const newRole = input.role ?? user.role;
  let moved = 0;
  if (user.role === "manager" && newRole !== "manager" && (await teamSize(user._id)) > 0) {
    moved = await requireTeamMove(user, input.reassignToManagerId);
  }

  if (newRole === "employee") {
    const targetManagerId = input.managerId ?? (user.role === "employee" ? user.managerId?.toString() : undefined);
    if (!targetManagerId) throw badRequest("managerId: employees must be assigned to a manager");
    const manager = await requireActiveManager(targetManagerId, id);
    if (user.role === "employee" && user.managerId && !user.managerId.equals(manager._id)) {
      await handOverOpenTasks(user.managerId, manager._id, [user._id]);
    }
    if (!user.managerId?.equals(manager._id)) {
      await notify(user._id, { type: "team.reassigned", message: `You now report to ${manager.name}.`, link: "/profile" });
      await notify(manager._id, { type: "team.joined", message: `${user.name} has joined your team.`, link: "/employees" });
    }
    user.managerId = manager._id;
  } else {
    user.managerId = null;
  }
  user.role = newRole;
  await user.save();

  const changes = diff(before, user.toObject(), ["name", "email", "role", "managerId", "departmentId", "designation", "phone", "joiningDate"]);
  if (Object.keys(changes).length) {
    await recordAudit({
      actor: actor.id, action: "user.updated", entityType: "user", entityId: user._id,
      summary: `Updated ${user.name}${moved ? ` and moved ${moved} employee(s) to a new manager` : ""}`, details: changes,
    });
  }
  await user.populate(POPULATE);
  return user;
}

export async function setUserStatus(actor: Actor, id: string, input: SetStatusInput) {
  if (id === actor.id && !input.isActive) throw badRequest("You can't deactivate your own account");
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (user.role === "admin" && !input.isActive) await requireAnotherAdmin(user._id);

  let moved = 0;
  if (!input.isActive && user.role === "manager" && (await teamSize(user._id)) > 0) {
    moved = await requireTeamMove(user, input.reassignToManagerId);
  }
  if (input.isActive && user.role === "employee" && user.managerId) {
    const manager = await User.findById(user.managerId);
    if (!manager?.isActive || manager.role !== "manager") {
      throw badRequest("This employee's manager is no longer active. Assign a new manager before reactivating.");
    }
  }

  user.isActive = input.isActive;
  await user.save();
  await recordAudit({
    actor: actor.id, action: input.isActive ? "user.activated" : "user.deactivated", entityType: "user", entityId: user._id,
    summary: `${input.isActive ? "Activated" : "Deactivated"} ${user.name}${moved ? ` and moved ${moved} employee(s)` : ""}`,
  });
  await user.populate(POPULATE);
  return user;
}

/** Sets a temporary password; the user must change it at next sign-in and is signed out everywhere. */
export async function resetUserPassword(actor: Actor, id: string, temporaryPassword: string) {
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (id === actor.id) throw badRequest("Change your own password from your profile");
  user.password = temporaryPassword;
  user.mustChangePassword = true;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  await recordAudit({ actor: actor.id, action: "user.password_reset", entityType: "user", entityId: user._id, summary: `Reset the password of ${user.name}` });
}

// ---------- Profile photos ----------

/** People manage their own photo; admins can manage anyone's. */
function requireCanEditPhoto(actor: Actor, id: string) {
  if (actor.id !== id && actor.role !== "admin") throw forbidden("You can only change your own photo");
}

/** Everything needed to stream someone's photo. */
export async function getPhoto(id: string) {
  const user = await User.findById(id).select("avatarFileId");
  if (!user?.avatarFileId) throw notFound("Photo");
  const file = await mongoose.connection.db!.collection("avatars.files").findOne({ _id: user.avatarFileId });
  if (!file) throw notFound("Photo");
  return {
    contentType: (file.metadata as { contentType?: string } | undefined)?.contentType ?? "image/jpeg",
    length: file.length as number,
    open: () => openFile(user.avatarFileId!, "avatars"),
  };
}

export async function setPhoto(actor: Actor, id: string, file: Express.Multer.File | undefined) {
  requireCanEditPhoto(actor, id);
  if (!file) throw badRequest('Attach an image in the "file" field');
  const contentType = sniffImage(file.buffer);
  if (!contentType) throw badRequest("Use a PNG, JPEG, WebP or GIF image");
  const user = await User.findById(id);
  if (!user) throw notFound("User");

  const previous = user.avatarFileId;
  user.avatarFileId = await storeFile(file.buffer, `avatar-${id}`, contentType, "avatars");
  await user.save();
  if (previous) await deleteFile(previous, "avatars");
  if (actor.id !== id) {
    await recordAudit({ actor: actor.id, action: "user.photo_changed", entityType: "user", entityId: user._id, summary: `Changed the profile photo of ${user.name}` });
  }
  await user.populate(POPULATE);
  return user;
}

export async function removePhoto(actor: Actor, id: string) {
  requireCanEditPhoto(actor, id);
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (user.avatarFileId) {
    await deleteFile(user.avatarFileId, "avatars");
    user.avatarFileId = null;
    await user.save();
  }
  await user.populate(POPULATE);
  return user;
}
