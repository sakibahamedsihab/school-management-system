import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors.js";
import { initializeAnnualExams, listAssessmentsForUser, listExams } from "./exams.service.js";

export const initializeExamsController: RequestHandler = async (req, res) => {
  const data = await initializeAnnualExams(req.body);
  res.status(201).json({ success: true, data });
};

export const listExamsController: RequestHandler = async (req, res) => {
  const academicYearId = String(req.query.academicYearId ?? "").trim();
  if (!academicYearId) {
    throw new AppError(400, "MISSING_QUERY_PARAMS", "academicYearId is required");
  }
  const schoolClassId =
    typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined;

  const items = await listExams(academicYearId, schoolClassId);
  res.status(200).json({ success: true, data: { items } });
};

export const listAssessmentsController: RequestHandler = async (req, res) => {
  const items = await listAssessmentsForUser(req.auth!, {
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    examId: typeof req.query.examId === "string" ? req.query.examId : undefined,
  });
  res.status(200).json({ success: true, data: { items } });
};
