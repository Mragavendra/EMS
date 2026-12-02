import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../../modules/user/user.module";
import { config } from "../../config/env";
import { HttpError, badRequest, conflict, unauthorized } from "../../shared/errors";
import { sendMail } from "../../shared/mailer";
import { recordAudit } from "../audit/audit.service";
import type { Actor } from "../../middleware/auth.middleware";
import type { ChangePasswordInput, LoginInput, ResetPasswordInput, UpdateProfileInput } from "../../validations/auth/auth.validation";

const RESET_LINK_TTL_MS = 30 * 60 * 1000;

// Spends the same bcrypt time when an email doesn't exist, so response timing
// doesn't reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Checks credentials. Returns the user; the controller starts the session. */
export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email }).select("+password");
  if (!user) {
    await bcrypt.compare(input.password, DUMMY_HASH);
    throw unauthorized("Invalid email or password");
  }
  if (!(await user.comparePassword(input.password))) throw unauthorized("Invalid email or password");
  if (!user.isActive) throw new HttpError(403, "Your account is deactivated. Contact your administrator.");

  user.lastLoginAt = new Date();
  await user.save();
  await recordAudit({ actor: user._id, action: "auth.login", entityType: "auth", entityId: user._id, summary: `${user.name} signed in` });
  return user;
}

/** Invalidates every session of the user, on every device. */
export async function logoutEverywhere(actor: Actor) {
  await User.updateOne({ _id: actor.id }, { $inc: { tokenVersion: 1 } });
}

export async function currentUser(actor: Actor) {
  const user = await User.findById(actor.id);
  if (!user) throw unauthorized();
  return user;
}

export async function updateOwnProfile(actor: Actor, input: UpdateProfileInput) {
  const user = await User.findById(actor.id).select("+password");
  if (!user) throw unauthorized();

  if (input.email && input.email !== user.email) {
    if (!input.currentPassword || !(await user.comparePassword(input.currentPassword))) {
      throw badRequest("Enter your current password to change your email");
    }
    if (await User.exists({ email: input.email, _id: { $ne: user._id } })) throw conflict("A user with this email already exists");
    user.email = input.email;
  }
  if (input.name !== undefined) user.name = input.name;
  if (input.phone !== undefined) user.phone = input.phone;
  if (input.address !== undefined) user.address = input.address;
  if (input.dateOfBirth !== undefined) user.dateOfBirth = input.dateOfBirth ? new Date(input.dateOfBirth) : null;
  if (input.emergencyContact !== undefined) user.emergencyContact = input.emergencyContact;

  await user.save();
  return user;
}

/** Changes the password and signs out all other sessions (the controller re-issues this one). */
export async function changePassword(actor: Actor, input: ChangePasswordInput) {
  const user = await User.findById(actor.id).select("+password");
  if (!user) throw unauthorized();
  if (!(await user.comparePassword(input.currentPassword))) throw badRequest("Current password is incorrect");
  if (input.currentPassword === input.newPassword) throw badRequest("New password must be different from the current one");

  user.password = input.newPassword;
  user.mustChangePassword = false;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  await recordAudit({ actor: user._id, action: "auth.password_changed", entityType: "auth", entityId: user._id, summary: `${user.name} changed their password` });
  return user;
}

/** Emails a reset link if the account exists. Never reveals whether it does. */
export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email, isActive: true });
  if (!user) return;
  const token = crypto.randomBytes(32).toString("hex");
  user.passwordResetTokenHash = hashToken(token);
  user.passwordResetExpires = new Date(Date.now() + RESET_LINK_TTL_MS);
  await user.save();
  await sendMail({
    to: user.email,
    subject: "Reset your EMS password",
    text:
      `Hi ${user.name},\n\nUse this link to set a new password. It expires in 30 minutes:\n` +
      `${config.frontendUrl}/reset-password?token=${token}\n\n` +
      "If you didn't ask for this, you can ignore this email.\n",
  });
}

export async function resetPassword(input: ResetPasswordInput) {
  const user = await User.findOne({
    passwordResetTokenHash: hashToken(input.token),
    passwordResetExpires: { $gt: new Date() },
    isActive: true,
  });
  if (!user) throw badRequest("This reset link is invalid or has expired. Request a new one.");

  user.password = input.password;
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  user.mustChangePassword = false;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  await recordAudit({ actor: user._id, action: "auth.password_reset", entityType: "auth", entityId: user._id, summary: `${user.name} reset their password by email` });
}
