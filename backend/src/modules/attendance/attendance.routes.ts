import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireTeacherOrAdmin } from "../../middleware/authorize.js";
import { validateBody } from "../../middleware/validate.js";
import {
  getRosterController,
  getStudentReportController,
  getSummaryReportController,
  submitAttendanceBatchController,
  updateAttendanceEntryController,
} from "./attendance.controller.js";
import {
  submitAttendanceBatchSchema,
  updateAttendanceEntrySchema,
} from "./attendance.schema.js";

export const attendanceRouter = Router();

attendanceRouter.use(requireAuth, requireTeacherOrAdmin);

attendanceRouter.get("/roster", getRosterController);
attendanceRouter.post("/", validateBody(submitAttendanceBatchSchema), submitAttendanceBatchController);
attendanceRouter.patch("/:id", validateBody(updateAttendanceEntrySchema), updateAttendanceEntryController);
attendanceRouter.get("/reports/summary", getSummaryReportController);
attendanceRouter.get("/reports/student/:enrollmentId", getStudentReportController);
