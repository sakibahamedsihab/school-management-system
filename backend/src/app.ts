import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: "ok",
        service: "school-management-api",
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        database: env.DATABASE_URL ? "configured" : "not_configured",
      },
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
