import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import mongoose from "mongoose";
import { config } from "./config/env";
import { logger } from "./shared/logger";
import { errorHandler } from "./middleware/error-handler";
import { createLimiters } from "./middleware/rate-limit";
import { registerRoutes } from "./routes";

export function createApp(options: { rateLimit?: boolean } = {}) {
  const app = express();
  const limiters = createLimiters(options.rateLimit ?? !config.isTest);

  app.set("trust proxy", config.trustProxy);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    }),
  );
  if (!config.isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: { ignore: (req) => req.url === "/api/health" },
        customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
      }),
    );
  }
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use("/api", limiters.api);

  app.get("/api/health", (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", database: dbUp ? "up" : "down" });
  });

  registerRoutes(app, limiters);

  app.use((_req, res) => {
    res.status(404).json({ message: "Route not found" });
  });
  app.use(errorHandler);
  return app;
}
