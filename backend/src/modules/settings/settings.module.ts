import mongoose, { Schema } from "mongoose";

export interface ISettings {
  _id: string;
  companyName: string;
  timezone: string;
  /** Local time after which a check-in is late, HH:MM. */
  workStart: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekendDays: number[];
  leaveAllowance: { casual: number; sick: number; earned: number };
  /** Maximum unused earned leave carried into the next year (0 = none). */
  earnedCarryForwardMax: number;
  /** Give people who join mid-year a proportional allowance in their first year. */
  prorateNewJoiners: boolean;
  updatedAt?: Date;
}

const SettingsSchema = new Schema<ISettings>(
  {
    _id: { type: String, default: "company" },
    companyName: { type: String, trim: true, maxlength: 80 },
    timezone: String,
    workStart: String,
    weekendDays: [Number],
    leaveAllowance: { casual: Number, sick: Number, earned: Number },
    earnedCarryForwardMax: Number,
    prorateNewJoiners: Boolean,
  },
  { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
);

export default mongoose.model<ISettings>("Settings", SettingsSchema);
