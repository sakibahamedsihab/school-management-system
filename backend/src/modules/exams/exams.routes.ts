import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin, requireTeacherOrAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  initializeExamsController,
  listAssessmentsController,
  listExamsController,
} from "./exams.controller.js";
import { initializeExamsSchema } from "./exams.schema.js";

export const examsRouter = Router();
examsRouter.use(requireAuth, requireTeacherOrAdmin);

examsRouter.post(
  "/initialize",
  requireAdmin,
  validateBody(initializeExamsSchema),
  initializeExamsController
);
examsRouter.get("/", listExamsController);

export const assessmentsRouter = Router();
assessmentsRouter.use(requireAuth, requireTeacherOrAdmin);

assessmentsRouter.get("/", listAssessmentsController);
