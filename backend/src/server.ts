import { config, assertConfig, configWarnings } from "./config/env";
import mongoose from "mongoose";
import { createApp } from "./app";
import { connectDB } from "./config/database";
import { logger } from "./shared/logger";
import { ensureEmployeeCodes } from "./modules/user/user.module";
import { startScheduler } from "./jobs/scheduler";
import { loadSettings } from "./services/settings/settings.service";

async function main() {
  assertConfig();
  for (const warning of configWarnings()) logger.warn(warning);
  await connectDB();
  await ensureEmployeeCodes();
  await loadSettings();

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(`Backend server running on http://localhost:${config.port}`);
  });
  const stopScheduler = startScheduler();

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down");
    stopScheduler();
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error) => {
  logger.fatal({ err: error }, "Failed to start server");
  process.exit(1);
});
