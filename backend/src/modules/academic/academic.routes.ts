import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createAcademicYearController,
  activateAcademicYearController,
  createClassController,
  createSubjectController,
  listAcademicYearsController,
  listClassesController,
  listSubjectsController,
  updateAcademicYearController,
  updateClassController,
  updateSubjectController,
} from "./academic.controller.js";
import {
  createAcademicYearSchema,
  createClassSchema,
  createSubjectSchema,
  updateAcademicYearSchema,
  activateAcademicYearSchema,
  updateClassSchema,
  updateSubjectSchema,
} from "./academic.schema.js";

export const academicRouter = Router();

// Academic Years
academicRouter.get("/academic-years", requireAuth, listAcademicYearsController);
academicRouter.post(
  "/academic-years",
  requireAuth,
  requireAdmin,
  validateBody(createAcademicYearSchema),
  createAcademicYearController
);
academicRouter.patch(
  "/academic-years/:id/activate",
  requireAuth,
  requireAdmin,
  validateBody(activateAcademicYearSchema),
  activateAcademicYearController
);
academicRouter.patch(
  "/academic-years/:id",
  requireAuth,
  requireAdmin,
  validateBody(updateAcademicYearSchema),
  updateAcademicYearController
);

// School Classes
academicRouter.get("/classes", requireAuth, listClassesController);
academicRouter.post(
  "/classes",
  requireAuth,
  requireAdmin,
  validateBody(createClassSchema),
  createClassController
);
academicRouter.patch(
  "/classes/:id",
  requireAuth,
  requireAdmin,
  validateBody(updateClassSchema),
  updateClassController
);

// Subjects
academicRouter.get("/subjects", requireAuth, listSubjectsController);
academicRouter.post(
  "/subjects",
  requireAuth,
  requireAdmin,
  validateBody(createSubjectSchema),
  createSubjectController
);
academicRouter.patch(
  "/subjects/:id",
  requireAuth,
  requireAdmin,
  validateBody(updateSubjectSchema),
  updateSubjectController
);
