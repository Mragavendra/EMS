import mongoose, { Schema, Types } from "mongoose";
import type { LeaveType } from "./leave-request.module";

/** A manual change to someone's leave entitlement for a year (positive grants days, negative removes them). */
export interface ILeaveAdjustment {
  userId: Types.ObjectId;
  year: number;
  type: Exclude<LeaveType, "unpaid">;
  days: number;
  reason: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
}

const LeaveAdjustmentSchema = new Schema<ILeaveAdjustment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    year: { type: Number, required: true },
    type: { type: String, enum: ["casual", "sick", "earned"], required: true },
    days: { type: Number, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

LeaveAdjustmentSchema.index({ userId: 1, year: 1 });

export default mongoose.model<ILeaveAdjustment>("LeaveAdjustment", LeaveAdjustmentSchema);
