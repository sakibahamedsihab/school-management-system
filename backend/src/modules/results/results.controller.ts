import type { RequestHandler } from "express";
import {
  calculateEnrollmentResultPreview,
  listPublishedResults,
  publishEnrollmentResult,
  recalculateClassMeritPositions,
} from "./results.service.js";

export const previewResultController: RequestHandler = async (req, res) => {
  const gradingPolicyId =
    typeof req.query.gradingPolicyId === "string" ? req.query.gradingPolicyId : undefined;
  const data = await calculateEnrollmentResultPreview(
    String(req.params.enrollmentId),
    gradingPolicyId
  );
  res.status(200).json({ success: true, data });
};

export const publishResultController: RequestHandler = async (req, res) => {
  const data = await publishEnrollmentResult(req.auth!, req.body);
  res.status(201).json({ success: true, data });
};

export const listPublishedResultsController: RequestHandler = async (req, res) => {
  const items = await listPublishedResults({
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    enrollmentId:
      typeof req.query.enrollmentId === "string" ? req.query.enrollmentId : undefined,
  });
  res.status(200).json({ success: true, data: { items } });
};

export const recalculateMeritController: RequestHandler = async (req, res) => {
  const data = await recalculateClassMeritPositions(
    req.body.schoolClassId,
    req.body.academicYearId
  );
  res.status(200).json({ success: true, data });
};
