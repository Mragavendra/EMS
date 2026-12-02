import mongoose, { Schema } from "mongoose";

export interface IHoliday {
  /** Calendar date, YYYY-MM-DD. */
  date: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

const HolidaySchema = new Schema<IHoliday>(
  {
    date: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
  },
  { timestamps: true },
);

const Holiday = mongoose.model<IHoliday>("Holiday", HolidaySchema);
export default Holiday;
