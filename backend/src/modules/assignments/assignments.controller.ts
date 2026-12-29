import type { RequestHandler } from "express";
import {
  listClassTeacherAssignments,
  listSubjectTeacherAssignments,
  updateClassTeacherAssignmentStatus,
  updateSubjectTeacherAssignmentStatus,
  upsertClassTeacherAssignment,
  upsertSubjectTeacherAssignment,
} from "./assignments.service.js";

export const listClassTeachersController: RequestHandler = async (req, res) => {
  const items = await listClassTeacherAssignments({
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    teacherId: typeof req.query.teacherId === "string" ? req.query.teacherId : undefined,
  });
  res.status(200).json({ success: true, data: { items } });
};

export const assignClassTeacherController: RequestHandler = async (req, res) => {
  const item = await upsertClassTeacherAssignment(req.body);
  res.status(201).json({ success: true, data: item });
};

export const updateClassTeacherStatusController: RequestHandler = async (req, res) => {
  const item = await updateClassTeacherAssignmentStatus(
    String(req.params.id),
    req.body.isActive
  );
  res.status(200).json({ success: true, data: item });
};

export const listSubjectTeachersController: RequestHandler = async (req, res) => {
  const items = await listSubjectTeacherAssignments({
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    subjectId: typeof req.query.subjectId === "string" ? req.query.subjectId : undefined,
    teacherId: typeof req.query.teacherId === "string" ? req.query.teacherId : undefined,
  });
  res.status(200).json({ success: true, data: { items } });
};

export const assignSubjectTeacherController: RequestHandler = async (req, res) => {
  const item = await upsertSubjectTeacherAssignment(req.body);
  res.status(201).json({ success: true, data: item });
};

export const updateSubjectTeacherStatusController: RequestHandler = async (req, res) => {
  const item = await updateSubjectTeacherAssignmentStatus(
    String(req.params.id),
    req.body.isActive
  );
  res.status(200).json({ success: true, data: item });
};
