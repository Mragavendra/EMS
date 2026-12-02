import mongoose from "mongoose";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export type Bucket = "attachments" | "avatars";

function bucket(name: Bucket) {
  if (!mongoose.connection.db) throw new Error("Database is not connected");
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: name });
}

/** Stores a file in GridFS and returns its id. */
export async function storeFile(buffer: Buffer, filename: string, contentType: string, name: Bucket = "attachments") {
  const upload = bucket(name).openUploadStream(filename, { metadata: { contentType } });
  await pipeline(Readable.from(buffer), upload);
  return upload.id as mongoose.Types.ObjectId;
}

export function openFile(fileId: mongoose.Types.ObjectId, name: Bucket = "attachments") {
  return bucket(name).openDownloadStream(fileId);
}

export async function deleteFile(fileId: mongoose.Types.ObjectId, name: Bucket = "attachments") {
  try {
    await bucket(name).delete(fileId);
  } catch {
    // Already gone; nothing to do.
  }
}

/**
 * Identifies an image from its first bytes rather than trusting the upload's
 * declared type. Only raster formats are allowed (SVG can carry scripts).
 */
export function sniffImage(buffer: Buffer): "image/png" | "image/jpeg" | "image/webp" | "image/gif" | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0x89 && buffer.toString("ascii", 1, 4) === "PNG") return "image/png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.toString("ascii", 0, 4) === "GIF8") return "image/gif";
  return null;
}
