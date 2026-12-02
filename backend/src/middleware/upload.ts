import multer from "multer";
import { config } from "../config/env";

/** Profile photos: one image up to 2 MB, kept in memory until stored in GridFS. */
export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
}).single("file");

/** Task attachments: one file up to MAX_UPLOAD_MB (default 5 MB). */
export const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
}).single("file");
