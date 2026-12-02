import mongoose, { Schema } from "mongoose";

export interface IDepartment {
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80, unique: true },
    description: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collation: { locale: "en", strength: 2 } },
);

export default mongoose.model<IDepartment>("Department", DepartmentSchema);
