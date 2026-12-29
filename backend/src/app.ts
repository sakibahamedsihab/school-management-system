import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { checkDatabaseHealth } from "./lib/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { academicRouter } from "./modules/academic/academic.routes.js";
import { assignmentsRouter } from "./modules/assignments/assignments.routes.js";
import { attendanceRouter } from "./modules/attendance/attendance.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { assessmentsRouter, examsRouter } from "./modules/exams/exams.routes.js";
import { marksRouter } from "./modules/marks/marks.routes.js";
import { reportsRouter } from "./modules/reports/reports.routes.js";
import { resultsRouter } from "./modules/results/results.routes.js";
import { enrollmentsRouter, studentsRouter } from "./modules/students/students.routes.js";
import { teachersRouter } from "./modules/teachers/teachers.routes.js";

export function createApp() {
  const app = express();

  // Trust reverse proxy headers (Render, Railway, Vercel, Nginx)
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", async (_req, res) => {
    const database = await checkDatabaseHealth();
    const isHealthy = database === "connected";

    res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      data: {
        status: isHealthy ? "ok" : "degraded",
        service: "school-management-api",
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
        database,
      },
    });
  });

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1", academicRouter);
  app.use("/api/v1/teachers", teachersRouter);
  app.use("/api/v1/assignments", assignmentsRouter);
  app.use("/api/v1/attendance", attendanceRouter);
  app.use("/api/v1/exams", examsRouter);
  app.use("/api/v1/assessments", assessmentsRouter);
  app.use("/api/v1", marksRouter);
  app.use("/api/v1/results", resultsRouter);
  app.use("/api/v1/reports", reportsRouter);
  app.use("/api/v1/students", studentsRouter);
  app.use("/api/v1/enrollments", enrollmentsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
