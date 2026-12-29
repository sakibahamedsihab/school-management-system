import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import {
  requireAdminMarkOverride,
  requireTeacherOrAdmin,
} from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  adminOverrideMarkController,
  adminUnlockAssessmentController,
  getAssessmentMarksController,
  saveMarksBatchController,
  submitMarksController,
} from "./marks.controller.js";
import {
  adminOverrideMarkSchema,
  adminUnlockAssessmentSchema,
  saveMarksBatchSchema,
  submitMarksSchema,
} from "./marks.schema.js";

export const marksRouter = Router();

marksRouter.get(
  "/assessments/:assessmentId/marks",
  requireAuth,
  requireTeacherOrAdmin,
  getAssessmentMarksController
);
marksRouter.put(
  "/assessments/:assessmentId/marks",
  requireAuth,
  requireTeacherOrAdmin,
  validateBody(saveMarksBatchSchema),
  saveMarksBatchController
);
marksRouter.post(
  "/assessments/:assessmentId/marks/submit",
  requireAuth,
  requireTeacherOrAdmin,
  validateBody(submitMarksSchema),
  submitMarksController
);
marksRouter.post(
  "/assessments/:assessmentId/marks/unlock",
  requireAuth,
  requireTeacherOrAdmin,
  validateBody(adminUnlockAssessmentSchema),
  requireAdminMarkOverride,
  adminUnlockAssessmentController
);
marksRouter.patch(
  "/marks/:markId/override",
  requireAuth,
  requireTeacherOrAdmin,
  validateBody(adminOverrideMarkSchema),
  requireAdminMarkOverride,
  adminOverrideMarkController
);
