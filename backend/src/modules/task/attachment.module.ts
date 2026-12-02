  import mongoose, { Schema, Types } from "mongoose";

  /** Metadata for a file stored in GridFS (bucket "attachments"). */
  export interface IAttachment {
    taskId: Types.ObjectId;
    fileId: Types.ObjectId;
    filename: string;
    contentType: string;
    size: number;
    uploadedBy: Types.ObjectId;
    createdAt: Date;
  }

  const AttachmentSchema = new Schema<IAttachment>(
    {
      taskId: { type: Schema.Types.ObjectId, ref: "Task", required: true, index: true },
      fileId: { type: Schema.Types.ObjectId, required: true },
      filename: { type: String, required: true, maxlength: 255 },
      contentType: { type: String, required: true },
      size: { type: Number, required: true },
      uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } },
  );

  export default mongoose.model<IAttachment>("Attachment", AttachmentSchema);
