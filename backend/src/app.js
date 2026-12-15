import express from "express";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import {
  apiLimiter,
  corsMiddleware,
  helmetMiddleware,
} from "./middleware/security.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import extensionRoutes from "./routes/extensionRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import scanRoutes from "./routes/scanRoutes.js";

export function createApp(options = {}) {
  const app = express();

  if (options.mlClient) {
    app.locals.mlClient = options.mlClient;
  }

  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: false, limit: "256kb" }));

  if (env.nodeEnv !== "test") {
    app.use(morgan("dev"));
  }

  app.use("/api/v1", apiLimiter);

  app.use("/api/v1/health", healthRoutes);
  app.use("/api/v1/auth", authRoutes);
  app.use("/api/v1/scans", scanRoutes);
  app.use("/api/v1/extension", extensionRoutes);
  app.use("/api/v1/analytics", analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();
