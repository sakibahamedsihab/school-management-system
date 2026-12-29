import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors.js";
import {
  getAssignedAttendanceClasses,
  getAttendanceSummaryReport,
  getClassAttendanceRoster,
  getStudentAttendanceReport,
  submitAttendanceBatch,
  updateAttendanceEntry,
} from "./attendance.service.js";

export const getMyClassesController: RequestHandler = async (req, res) => {
  const data = await getAssignedAttendanceClasses(req.auth!);
  res.status(200).json({ success: true, data });
};

export const getRosterController: RequestHandler = async (req, res) => {
  const schoolClassId = String(req.query.schoolClassId ?? "").trim();
  const academicYearId = String(req.query.academicYearId ?? "").trim();
  const date = String(req.query.date ?? "").trim();

  if (!schoolClassId || !academicYearId || !date) {
    throw new AppError(
      400,
      "MISSING_QUERY_PARAMS",
      "schoolClassId, academicYearId, and date (YYYY-MM-DD) are required"
    );
  }

  const data = await getClassAttendanceRoster(req.auth!, schoolClassId, academicYearId, date);
  res.status(200).json({ success: true, data });
};

export const submitAttendanceBatchController: RequestHandler = async (req, res) => {
  const data = await submitAttendanceBatch(req.auth!, req.body);
  res.status(201).json({ success: true, data });
};

export const updateAttendanceEntryController: RequestHandler = async (req, res) => {
  const data = await updateAttendanceEntry(req.auth!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data });
};

export const getSummaryReportController: RequestHandler = async (req, res) => {
  const schoolClassId = String(req.query.schoolClassId ?? "").trim();
  const academicYearId = String(req.query.academicYearId ?? "").trim();
  const startDate = String(req.query.startDate ?? "").trim();
  const endDate = String(req.query.endDate ?? "").trim();

  if (!schoolClassId || !academicYearId || !startDate || !endDate) {
    throw new AppError(
      400,
      "MISSING_QUERY_PARAMS",
      "schoolClassId, academicYearId, startDate, and endDate are required"
    );
  }

  const data = await getAttendanceSummaryReport(req.auth!, {
    schoolClassId,
    academicYearId,
    startDate,
    endDate,
  });
  res.status(200).json({ success: true, data });
};

export const getStudentReportController: RequestHandler = async (req, res) => {
  const data = await getStudentAttendanceReport(req.auth!, String(req.params.enrollmentId));
  res.status(200).json({ success: true, data });
};
