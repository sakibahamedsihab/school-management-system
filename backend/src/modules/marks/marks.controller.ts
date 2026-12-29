import type { RequestHandler } from "express";
import {
  adminOverrideMark,
  adminUnlockAssessment,
  getAssessmentMarksRoster,
  saveMarksBatch,
  submitAndLockMarks,
} from "./marks.service.js";

export const getAssessmentMarksController: RequestHandler = async (req, res) => {
  const data = await getAssessmentMarksRoster(req.auth!, String(req.params.assessmentId));
  res.status(200).json({ success: true, data });
};

export const saveMarksBatchController: RequestHandler = async (req, res) => {
  const data = await saveMarksBatch(req.auth!, String(req.params.assessmentId), req.body);
  res.status(200).json({ success: true, data });
};

export const submitMarksController: RequestHandler = async (req, res) => {
  const data = await submitAndLockMarks(req.auth!, String(req.params.assessmentId), req.body);
  res.status(200).json({ success: true, data });
};

export const adminUnlockAssessmentController: RequestHandler = async (req, res) => {
  const data = await adminUnlockAssessment(req.auth!, String(req.params.assessmentId), req.body);
  res.status(200).json({ success: true, data });
};

export const adminOverrideMarkController: RequestHandler = async (req, res) => {
  const data = await adminOverrideMark(req.auth!, String(req.params.markId), req.body);
  res.status(200).json({ success: true, data });
};
