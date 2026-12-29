import type { RequestHandler } from "express";
import { parsePagination } from "../../lib/pagination.js";
import { createTeacher, listTeachers, updateTeacher } from "./teachers.service.js";

export const listTeachersController: RequestHandler = async (req, res) => {
  const params = parsePagination(req.query as Record<string, unknown>);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
  const isActive =
    req.query.isActive === "true"
      ? true
      : req.query.isActive === "false"
        ? false
        : undefined;

  const result = await listTeachers(params, search, isActive);
  res.status(200).json({ success: true, data: result });
};

export const createTeacherController: RequestHandler = async (req, res) => {
  const teacher = await createTeacher(req.body);
  res.status(201).json({ success: true, data: teacher });
};

export const updateTeacherController: RequestHandler = async (req, res) => {
  const teacher = await updateTeacher(String(req.params.id), req.body);
  res.status(200).json({ success: true, data: teacher });
};
