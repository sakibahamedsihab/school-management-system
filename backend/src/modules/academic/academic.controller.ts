import type { RequestHandler } from "express";
import { activateAcademicYear } from "./academic.service.js";
import {
  createAcademicYear,
  createClass,
  createSubject,
  listAcademicYears,
  listClasses,
  listSubjects,
  updateAcademicYear,
  updateClass,
  updateSubject,
} from "./academic.service.js";

// Academic Years
export const listAcademicYearsController: RequestHandler = async (_req, res) => {
  const items = await listAcademicYears();
  res.status(200).json({ success: true, data: { items } });
};

export const createAcademicYearController: RequestHandler = async (req, res) => {
  const item = await createAcademicYear(req.body);
  res.status(201).json({ success: true, data: item });
};

export const updateAcademicYearController: RequestHandler = async (req, res) => {
  const item = await updateAcademicYear(String(req.params.id), req.body);
  res.status(200).json({ success: true, data: item });
};

export const activateAcademicYearController: RequestHandler = async (req, res) => {
  const item = await activateAcademicYear(req.auth!, String(req.params.id), req.body);
  res.status(200).json({ success: true, data: item });
};

// Classes
export const listClassesController: RequestHandler = async (req, res) => {
  const includeInactive = req.query.includeInactive === "true";
  const items = await listClasses(includeInactive);
  res.status(200).json({ success: true, data: { items } });
};

export const createClassController: RequestHandler = async (req, res) => {
  const item = await createClass(req.body);
  res.status(201).json({ success: true, data: item });
};

export const updateClassController: RequestHandler = async (req, res) => {
  const item = await updateClass(String(req.params.id), req.body);
  res.status(200).json({ success: true, data: item });
};

// Subjects
export const listSubjectsController: RequestHandler = async (req, res) => {
  const schoolClassId =
    typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined;
  const includeInactive = req.query.includeInactive === "true";
  const items = await listSubjects(schoolClassId, includeInactive);
  res.status(200).json({ success: true, data: { items } });
};

export const createSubjectController: RequestHandler = async (req, res) => {
  const item = await createSubject(req.body);
  res.status(201).json({ success: true, data: item });
};

export const updateSubjectController: RequestHandler = async (req, res) => {
  const item = await updateSubject(String(req.params.id), req.body);
  res.status(200).json({ success: true, data: item });
};
