import mongoose, { Schema, Types } from "mongoose";

export type LeaveType = "casual" | "sick" | "earned" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";
export const LEAVE_TYPES: LeaveType[] = ["casual", "sick", "earned", "unpaid"];

export interface ILeaveRequest {
  userId: Types.ObjectId;
  type: LeaveType;
  startDate: string;
  endDate: string;
  /** Working days covered, excluding weekends and holidays. */
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNote?: string;
  /** When the request was also sent to admins (approver away or no answer in time). */
  escalatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LeaveRequestSchema = new Schema<ILeaveRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: LEAVE_TYPES, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    days: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ["pending", "approved", "rejected", "cancelled"], default: "pending" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    escalatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

LeaveRequestSchema.index({ userId: 1, startDate: 1 });
LeaveRequestSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<ILeaveRequest>("LeaveRequest", LeaveRequestSchema);
