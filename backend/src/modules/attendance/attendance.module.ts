import mongoose, { Schema, Types } from "mongoose";

export interface IAttendance {
  userId: Types.ObjectId;
  /** Company-local date, YYYY-MM-DD. */
  date: string;
  checkIn: Date;
  checkOut?: Date | null;
  isLate: boolean;
  workedMinutes?: number | null;
  /** Set when the day ended without a check-out. */
  missedCheckout: boolean;
  correctedBy?: Types.ObjectId | null;
  correctionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, default: null },
    isLate: { type: Boolean, default: false },
    workedMinutes: { type: Number, default: null },
    missedCheckout: { type: Boolean, default: false },
    correctedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    correctionReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

AttendanceSchema.index({ userId: 1, date: 1 }, { unique: true });
AttendanceSchema.index({ date: 1 });
AttendanceSchema.index({ checkOut: 1, missedCheckout: 1, date: 1 });

export default mongoose.model<IAttendance>("Attendance", AttendanceSchema);
