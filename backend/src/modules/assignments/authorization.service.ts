import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import type { RoleCode } from "../../generated/prisma/enums.js";
import type { AuthContext } from "../../middleware/auth.js";

export interface AssignmentCheckerDeps {
  hasClassTeacher: (
    teacherId: string,
    schoolClassId: string,
    academicYearId: string
  ) => Promise<boolean>;
  hasSubjectTeacher: (
    teacherId: string,
    schoolClassId: string,
    subjectId: string,
    academicYearId: string
  ) => Promise<boolean>;
}

const defaultDeps: AssignmentCheckerDeps = {
  async hasClassTeacher(teacherId, schoolClassId, academicYearId) {
    const prisma = getPrisma();
    const assignment = await prisma.classTeacherAssignment.findFirst({
      where: {
        teacherId,
        schoolClassId,
        academicYearId,
        isActive: true,
        teacher: { isActive: true },
      },
      select: { id: true },
    });
    return assignment !== null;
  },

  async hasSubjectTeacher(teacherId, schoolClassId, subjectId, academicYearId) {
    const prisma = getPrisma();
    const assignment = await prisma.subjectTeacherAssignment.findFirst({
      where: {
        teacherId,
        schoolClassId,
        subjectId,
        academicYearId,
        isActive: true,
        teacher: { isActive: true },
      },
      select: { id: true },
    });
    return assignment !== null;
  },
};

export function hasRole(auth: AuthContext, role: RoleCode): boolean {
  return auth.roles.includes(role);
}

export function isAdmin(auth: AuthContext): boolean {
  return hasRole(auth, "ADMIN");
}

export function isTeacher(auth: AuthContext): boolean {
  return hasRole(auth, "TEACHER");
}

export function assertRoles(auth: AuthContext | undefined, allowedRoles: RoleCode[]): void {
  if (!auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }
  if (!allowedRoles.some((role) => auth.roles.includes(role))) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission for this action");
  }
}

export async function assertCanAccessClassAttendance(
  auth: AuthContext | undefined,
  schoolClassId: string,
  academicYearId: string,
  deps: AssignmentCheckerDeps = defaultDeps
): Promise<{ via: "ADMIN" | "CLASS_TEACHER" }> {
  if (!auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  if (isAdmin(auth)) {
    return { via: "ADMIN" };
  }

  if (!isTeacher(auth) || !auth.teacherId) {
    throw new AppError(403, "FORBIDDEN", "Teacher profile required for attendance access");
  }

  const assigned = await deps.hasClassTeacher(auth.teacherId, schoolClassId, academicYearId);
  if (!assigned) {
    throw new AppError(
      403,
      "CLASS_TEACHER_REQUIRED",
      "You are not assigned as class teacher for this class and academic year"
    );
  }

  return { via: "CLASS_TEACHER" };
}

export async function assertCanAccessSubjectMarks(
  auth: AuthContext | undefined,
  schoolClassId: string,
  subjectId: string,
  academicYearId: string,
  deps: AssignmentCheckerDeps = defaultDeps
): Promise<{ via: "ADMIN" | "SUBJECT_TEACHER" }> {
  if (!auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  if (isAdmin(auth)) {
    return { via: "ADMIN" };
  }

  if (!isTeacher(auth) || !auth.teacherId) {
    throw new AppError(403, "FORBIDDEN", "Teacher profile required for marks access");
  }

  const assigned = await deps.hasSubjectTeacher(
    auth.teacherId,
    schoolClassId,
    subjectId,
    academicYearId
  );
  if (!assigned) {
    throw new AppError(
      403,
      "SUBJECT_TEACHER_REQUIRED",
      "You are not assigned to this subject for the selected class and academic year"
    );
  }

  return { via: "SUBJECT_TEACHER" };
}

export function assertCanOverrideSubmittedMarks(
  auth: AuthContext | undefined,
  reason: string | undefined
): void {
  if (!auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  if (!isAdmin(auth)) {
    throw new AppError(
      403,
      "ADMIN_OVERRIDE_REQUIRED",
      "Submitted marks are locked. Only an Admin may apply an audited override"
    );
  }

  if (!reason || reason.trim().length < 5) {
    throw new AppError(
      400,
      "OVERRIDE_REASON_REQUIRED",
      "A clear audit reason (minimum 5 characters) is required for Admin mark overrides"
    );
  }
}

export function assertCanEditAttendanceWithinWindow(
  auth: AuthContext | undefined,
  editDeadlineAt: Date,
  now: Date = new Date(),
  overrideReason?: string
): { isAdminOverride: boolean } {
  if (!auth) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const withinWindow = now.getTime() <= editDeadlineAt.getTime();
  if (withinWindow) {
    return { isAdminOverride: false };
  }

  if (!isAdmin(auth)) {
    throw new AppError(
      403,
      "ATTENDANCE_EDIT_WINDOW_EXPIRED",
      "The 30-minute attendance edit window has expired"
    );
  }

  if (!overrideReason || overrideReason.trim().length < 5) {
    throw new AppError(
      400,
      "OVERRIDE_REASON_REQUIRED",
      "A clear audit reason (minimum 5 characters) is required for Admin attendance corrections after the edit window"
    );
  }

  return { isAdminOverride: true };
}
