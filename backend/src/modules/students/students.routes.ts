import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createEnrollmentController,
  createStudentController,
  deleteStudentController,
  getStudentController,
  listEnrollmentsController,
  listStudentsController,
  promotionPreviewController,
  promoteStudentController,
  updateStudentController,
} from "./students.controller.js";
import {
  createEnrollmentSchema,
  createStudentSchema,
  deleteStudentSchema,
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
studentsRouter.delete(
  "/:id",
  requireAdmin,
  validateBody(deleteStudentSchema),
  deleteStudentController
);

export const enrollmentsRouter = Router();
enrollmentsRouter.use(requireAuth);

enrollmentsRouter.get("/promotion-preview", requireAdmin, promotionPreviewController);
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
