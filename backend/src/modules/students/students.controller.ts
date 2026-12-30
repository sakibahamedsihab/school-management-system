import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors.js";
import { parsePagination } from "../../lib/pagination.js";
import {
  createEnrollment,
  createStudent,
  deleteStudentWithPasswordVerification,
  getStudentById,
  getPromotionPreview,
  listEnrollments,
  listStudents,
  promoteStudent,
  updateStudent,
} from "./students.service.js";
import { promotionPreviewQuerySchema } from "./students.schema.js";

export const listStudentsController: RequestHandler = async (req, res) => {
  const params = parsePagination(req.query as Record<string, unknown>);
  const result = await listStudents(params, {
    search: typeof req.query.search === "string" ? req.query.search.trim() : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    isActive:
      req.query.isActive === "true"
        ? true
        : req.query.isActive === "false"
          ? false
          : undefined,
  });

  res.status(200).json({ success: true, data: result });
};

export const getStudentController: RequestHandler = async (req, res) => {
  const student = await getStudentById(String(req.params.id));
  res.status(200).json({ success: true, data: student });
};

export const createStudentController: RequestHandler = async (req, res) => {
  const student = await createStudent(req.body);
  res.status(201).json({ success: true, data: student });
};

export const updateStudentController: RequestHandler = async (req, res) => {
  const student = await updateStudent(String(req.params.id), req.body);
  res.status(200).json({ success: true, data: student });
};

export const deleteStudentController: RequestHandler = async (req, res) => {
  const data = await deleteStudentWithPasswordVerification(
    req.auth!,
    String(req.params.id),
    req.body.adminPassword
  );
  res.status(200).json({ success: true, data });
};

export const listEnrollmentsController: RequestHandler = async (req, res) => {
  const items = await listEnrollments({
    academicYearId:
      typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined,
    schoolClassId:
      typeof req.query.schoolClassId === "string" ? req.query.schoolClassId : undefined,
    studentId: typeof req.query.studentId === "string" ? req.query.studentId : undefined,
  });

  res.status(200).json({ success: true, data: { items } });
};

export const promotionPreviewController: RequestHandler = async (req, res) => {
  const parsed = promotionPreviewQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "fromAcademicYearId and toAcademicYearId are required");
  }
  const data = await getPromotionPreview(
    parsed.data.fromAcademicYearId,
    parsed.data.toAcademicYearId
  );
  res.status(200).json({ success: true, data });
};

export const createEnrollmentController: RequestHandler = async (req, res) => {
  const enrollment = await createEnrollment(req.body);
  res.status(201).json({ success: true, data: enrollment });
};

export const promoteStudentController: RequestHandler = async (req, res) => {
  const enrollment = await promoteStudent(req.body);
  res.status(201).json({ success: true, data: enrollment });
};
