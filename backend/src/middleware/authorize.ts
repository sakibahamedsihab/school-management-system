import type { Request, RequestHandler } from "express";
import type { RoleCode } from "../generated/prisma/enums.js";
import { AppError } from "../lib/errors.js";
import {
  assertCanAccessClassAttendance,
  assertCanAccessSubjectMarks,
  assertCanOverrideSubmittedMarks,
  assertRoles,
} from "../modules/assignments/authorization.service.js";

function readStringParam(
  req: Request,
  key: string
): string | undefined {
  const fromParams = req.params?.[key];
  if (typeof fromParams === "string" && fromParams.trim().length > 0) {
    return fromParams.trim();
  }
  const fromBody =
    req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>)[key] : undefined;
  if (typeof fromBody === "string" && fromBody.trim().length > 0) {
    return fromBody.trim();
  }
  const fromQuery = req.query?.[key];
  if (typeof fromQuery === "string" && fromQuery.trim().length > 0) {
    return fromQuery.trim();
  }
  return undefined;
}

export function requireRoles(...allowedRoles: RoleCode[]): RequestHandler {
  return (req, _res, next) => {
    try {
      assertRoles(req.auth, allowedRoles);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireAdmin: RequestHandler = requireRoles("ADMIN");

export const requireTeacherOrAdmin: RequestHandler = requireRoles("TEACHER", "ADMIN");

export const requireClassTeacherAccess: RequestHandler = async (req, _res, next) => {
  try {
    const schoolClassId = readStringParam(req, "schoolClassId");
    const academicYearId = readStringParam(req, "academicYearId");
    if (!schoolClassId || !academicYearId) {
      throw new AppError(
        400,
        "MISSING_SCOPE",
        "schoolClassId and academicYearId are required for attendance authorization"
      );
    }

    await assertCanAccessClassAttendance(req.auth, schoolClassId, academicYearId);
    next();
  } catch (err) {
    next(err);
  }
};

export const requireSubjectTeacherAccess: RequestHandler = async (req, _res, next) => {
  try {
    const schoolClassId = readStringParam(req, "schoolClassId");
    const subjectId = readStringParam(req, "subjectId");
    const academicYearId = readStringParam(req, "academicYearId");
    if (!schoolClassId || !subjectId || !academicYearId) {
      throw new AppError(
        400,
        "MISSING_SCOPE",
        "schoolClassId, subjectId, and academicYearId are required for marks authorization"
      );
    }

    await assertCanAccessSubjectMarks(req.auth, schoolClassId, subjectId, academicYearId);
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAdminMarkOverride: RequestHandler = (req, _res, next) => {
  try {
    const reason = readStringParam(req, "reason");
    assertCanOverrideSubmittedMarks(req.auth, reason);
    next();
  } catch (err) {
    next(err);
  }
};
