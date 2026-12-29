import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createAcademicYearController,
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
  updateClassSchema,
  updateSubjectSchema,
} from "./academic.schema.js";

export const academicRouter = Router();

academicRouter.use(requireAuth);

// Academic Years
academicRouter.get("/academic-years", listAcademicYearsController);
academicRouter.post(
  "/academic-years",
  requireAdmin,
  validateBody(createAcademicYearSchema),
  createAcademicYearController
);
academicRouter.patch(
  "/academic-years/:id",
  requireAdmin,
  validateBody(updateAcademicYearSchema),
  updateAcademicYearController
);

// School Classes
academicRouter.get("/classes", listClassesController);
academicRouter.post("/classes", requireAdmin, validateBody(createClassSchema), createClassController);
academicRouter.patch(
  "/classes/:id",
  requireAdmin,
  validateBody(updateClassSchema),
  updateClassController
);

// Subjects
academicRouter.get("/subjects", listSubjectsController);
academicRouter.post(
  "/subjects",
  requireAdmin,
  validateBody(createSubjectSchema),
  createSubjectController
);
academicRouter.patch(
  "/subjects/:id",
  requireAdmin,
  validateBody(updateSubjectSchema),
  updateSubjectController
);
