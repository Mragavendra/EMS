import mongoose from "mongoose";
import { config } from "./env";
import { logger } from "../shared/logger";

export async function connectDB(uri = config.mongoUri) {
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);
  logger.info("MongoDB connected");
}
