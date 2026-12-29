import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  assignClassTeacherController,
  assignSubjectTeacherController,
  listClassTeachersController,
  listSubjectTeachersController,
  updateClassTeacherStatusController,
  updateSubjectTeacherStatusController,
} from "./assignments.controller.js";
import {
  assignClassTeacherSchema,
  assignSubjectTeacherSchema,
  updateAssignmentStatusSchema,
} from "./assignments.schema.js";

export const assignmentsRouter = Router();

assignmentsRouter.use(requireAuth);

assignmentsRouter.get("/class-teachers", listClassTeachersController);
assignmentsRouter.post(
  "/class-teachers",
  requireAdmin,
  validateBody(assignClassTeacherSchema),
  assignClassTeacherController
);
assignmentsRouter.patch(
  "/class-teachers/:id",
  requireAdmin,
  validateBody(updateAssignmentStatusSchema),
  updateClassTeacherStatusController
);

assignmentsRouter.get("/subject-teachers", listSubjectTeachersController);
assignmentsRouter.post(
  "/subject-teachers",
  requireAdmin,
  validateBody(assignSubjectTeacherSchema),
  assignSubjectTeacherController
);
assignmentsRouter.patch(
  "/subject-teachers/:id",
  requireAdmin,
  validateBody(updateAssignmentStatusSchema),
  updateSubjectTeacherStatusController
);
