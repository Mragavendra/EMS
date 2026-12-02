import { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { HttpError } from "../shared/errors";
import { logger } from "../shared/logger";

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message, ...(error.code ? { code: error.code } : {}) });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ message: Object.values(error.errors).map((e) => e.message).join("; ") });
    return;
  }
  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: "Invalid identifier or field value" });
    return;
  }
  if (error instanceof multer.MulterError) {
    res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
      message: error.code === "LIMIT_FILE_SIZE" ? "File is too large" : error.message,
    });
    return;
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.parse.failed") {
    res.status(400).json({ message: "Request body is not valid JSON" });
    return;
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    res.status(409).json({ message: "A record with that value already exists" });
    return;
  }

  logger.error({ err: error, method: req.method, url: req.originalUrl }, "Request failed");
  res.status(500).json({ message: "Internal server error" });
};
