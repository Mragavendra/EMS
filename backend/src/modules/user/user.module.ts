import mongoose, { Schema, HydratedDocument, Types } from "mongoose";
import bcrypt from "bcryptjs";
import { nextSequence } from "../counter/counter.module";

export const ROLES = ["admin", "manager", "employee"] as const;
export type UserRole = (typeof ROLES)[number];

export interface IUser {
  employeeCode: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  isActive: boolean;
  managerId?: Types.ObjectId | null;
  departmentId?: Types.ObjectId | null;
  designation?: string;
  phone?: string;
  joiningDate?: Date | null;
  dateOfBirth?: Date | null;
  address?: string;
  emergencyContact?: { name?: string; phone?: string; relation?: string };
  mustChangePassword: boolean;
  tokenVersion: number;
  passwordResetTokenHash?: string | null;
  passwordResetExpires?: Date | null;
  lastLoginAt?: Date | null;
  /** Profile photo in the GridFS "avatars" bucket. */
  avatarFileId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>;
}

type UserModel = mongoose.Model<IUser, object, IUserMethods>;
export type UserDoc = HydratedDocument<IUser, IUserMethods>;

const UserSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    // Sparse so accounts created before codes existed don't collide; see ensureEmployeeCodes().
    employeeCode: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: [...ROLES], default: "employee" },
    isActive: { type: Boolean, default: true },
    managerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", default: null },
    designation: { type: String, trim: true, maxlength: 120 },
    phone: { type: String, trim: true, maxlength: 30 },
    joiningDate: { type: Date, default: null },
    dateOfBirth: { type: Date, default: null },
    address: { type: String, trim: true, maxlength: 500 },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 120 },
      phone: { type: String, trim: true, maxlength: 30 },
      relation: { type: String, trim: true, maxlength: 60 },
    },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpires: { type: Date, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
    avatarFileId: { type: Schema.Types.ObjectId, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.password;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpires;
        delete ret.tokenVersion;
        // Expose a cache-busting URL instead of the raw file id.
        ret.avatarUrl = ret.avatarFileId ? `/api/users/${ret._id}/avatar?v=${ret.avatarFileId}` : null;
        delete ret.avatarFileId;
        delete ret.__v;
        return ret;
      },
    },
  },
);

UserSchema.index({ managerId: 1, role: 1 });
UserSchema.index({ departmentId: 1 });
UserSchema.index({ name: "text", email: "text" });

UserSchema.pre("save", async function () {
  if (this.isNew && !this.employeeCode) {
    const seq = await nextSequence("employeeCode");
    this.employeeCode = `EMP${String(seq).padStart(4, "0")}`;
  }
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

UserSchema.methods.comparePassword = function (candidate: string) {
  return bcrypt.compare(candidate, this.password);
};

/** Gives an employee code to any account created before codes existed. Safe to run on every start. */
export async function ensureEmployeeCodes() {
  const missing = await User.find({ employeeCode: { $exists: false } }).sort({ createdAt: 1 });
  for (const user of missing) {
    const seq = await nextSequence("employeeCode");
    await User.updateOne({ _id: user._id }, { employeeCode: `EMP${String(seq).padStart(4, "0")}` });
  }
}

/** Fields safe to embed when populating a user reference. */
export const USER_SUMMARY = "name email role employeeCode designation isActive avatarFileId";

const User = mongoose.model<IUser, UserModel>("User", UserSchema);
export default User;
