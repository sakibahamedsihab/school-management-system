import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin, requireTeacherOrAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  listPublishedResultsController,
  previewResultController,
  publishResultController,
  recalculateMeritController,
} from "./results.controller.js";
import { publishResultSchema, recalculateMeritSchema } from "./results.schema.js";

export const resultsRouter = Router();
resultsRouter.use(requireAuth, requireTeacherOrAdmin);

resultsRouter.get("/", listPublishedResultsController);
resultsRouter.get("/preview/:enrollmentId", previewResultController);
resultsRouter.post(
  "/publish",
  requireAdmin,
  validateBody(publishResultSchema),
  publishResultController
);
resultsRouter.post(
  "/merit/recalculate",
  requireAdmin,
  validateBody(recalculateMeritSchema),
  recalculateMeritController
);
