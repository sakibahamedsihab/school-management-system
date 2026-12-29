import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  createTeacherController,
  listTeachersController,
  updateTeacherController,
} from "./teachers.controller.js";
import { createTeacherSchema, updateTeacherSchema } from "./teachers.schema.js";

export const teachersRouter = Router();

teachersRouter.use(requireAuth);

teachersRouter.get("/", listTeachersController);
teachersRouter.post("/", requireAdmin, validateBody(createTeacherSchema), createTeacherController);
teachersRouter.patch(
  "/:id",
  requireAdmin,
  validateBody(updateTeacherSchema),
  updateTeacherController
);
