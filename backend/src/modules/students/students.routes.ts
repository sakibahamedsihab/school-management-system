import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createEnrollmentController,
  createStudentController,
  getStudentController,
  listEnrollmentsController,
  listStudentsController,
  promoteStudentController,
  updateStudentController,
} from "./students.controller.js";
import {
  createEnrollmentSchema,
  createStudentSchema,
  promoteStudentSchema,
  updateStudentSchema,
} from "./students.schema.js";

export const studentsRouter = Router();
studentsRouter.use(requireAuth);

studentsRouter.get("/", listStudentsController);
studentsRouter.get("/:id", getStudentController);
studentsRouter.post("/", requireAdmin, validateBody(createStudentSchema), createStudentController);
studentsRouter.patch(
  "/:id",
  requireAdmin,
  validateBody(updateStudentSchema),
  updateStudentController
);

export const enrollmentsRouter = Router();
enrollmentsRouter.use(requireAuth);

enrollmentsRouter.get("/", listEnrollmentsController);
enrollmentsRouter.post(
  "/",
  requireAdmin,
  validateBody(createEnrollmentSchema),
  createEnrollmentController
);
enrollmentsRouter.post(
  "/promote",
  requireAdmin,
  validateBody(promoteStudentSchema),
  promoteStudentController
);
