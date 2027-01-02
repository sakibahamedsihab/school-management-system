import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { sortAttendanceRoster } from "../../lib/student-sort.js";
import type { AuthContext } from "../../middleware/auth.js";
import {
  assertCanAccessClassAttendance,
  assertCanEditAttendanceWithinWindow,
  isAdmin,
} from "../assignments/authorization.service.js";
import type {
  SubmitAttendanceBatchInput,
  UpdateAttendanceEntryInput,
} from "./attendance.schema.js";

const EDIT_WINDOW_MS = 30 * 60 * 1000;

function parseIsoDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function getTodayIsoUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getAssignedAttendanceClasses(auth: AuthContext) {
  const prisma = getPrisma();

  if (isAdmin(auth)) {
    const [years, classes] = await Promise.all([
      prisma.academicYear.findMany({
        orderBy: { year: "desc" },
        select: { id: true, year: true, name: true, isActive: true },
      }),
      prisma.schoolClass.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
        select: { id: true, name: true, code: true, displayOrder: true },
      }),
    ]);

    return {
      isAdmin: true,
      academicYears: years,
      classes,
      assignments: classes.flatMap((c) =>
        years.map((y) => ({
          schoolClassId: c.id,
          academicYearId: y.id,
        }))
      ),
    };
  }

  if (!auth.teacherId) {
    return { isAdmin: false, academicYears: [], classes: [], assignments: [] };
  }

  const rows = await prisma.classTeacherAssignment.findMany({
    where: {
      teacherId: auth.teacherId,
      isActive: true,
      schoolClass: { isActive: true },
    },
    include: {
      schoolClass: { select: { id: true, name: true, code: true, displayOrder: true } },
      academicYear: { select: { id: true, year: true, name: true, isActive: true } },
    },
    orderBy: [
      { academicYear: { year: "desc" } },
      { schoolClass: { displayOrder: "asc" } },
    ],
  });

  const yearMap = new Map<string, { id: string; year: number; name: string; isActive: boolean }>();
  const classMap = new Map<
    string,
    { id: string; name: string; code: string; displayOrder: number }
  >();

  for (const row of rows) {
    yearMap.set(row.academicYear.id, row.academicYear);
    classMap.set(row.schoolClass.id, row.schoolClass);
  }

  return {
    isAdmin: false,
    academicYears: Array.from(yearMap.values()).sort((a, b) => b.year - a.year),
    classes: Array.from(classMap.values()).sort((a, b) => a.displayOrder - b.displayOrder),
    assignments: rows.map((r) => ({
      schoolClassId: r.schoolClassId,
      academicYearId: r.academicYearId,
    })),
  };
}

export async function getClassAttendanceRoster(
  auth: AuthContext,
  schoolClassId: string,
  academicYearId: string,
  dateStr: string
) {
  await assertCanAccessClassAttendance(auth, schoolClassId, academicYearId);

  const prisma = getPrisma();
  const date = parseIsoDate(dateStr);

  const [enrollments, session] = await Promise.all([
    prisma.enrollment.findMany({
      where: {
        schoolClassId,
        academicYearId,
        status: "ACTIVE",
      },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true },
        },
        attendances: {
          where: { date },
          select: {
            id: true,
            status: true,
            submittedAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: [{ student: { studentCode: "asc" } }, { studentId: "asc" }],
    }),
    prisma.attendanceSession.findUnique({
      where: {
        schoolClassId_academicYearId_date: {
          schoolClassId,
          academicYearId,
          date,
        },
      },
    }),
  ]);

  const now = new Date();
  const canEdit = session ? now.getTime() <= session.editDeadlineAt.getTime() : true;

  return {
    schoolClassId,
    academicYearId,
    date: dateStr,
    session: session
      ? {
          id: session.id,
          submittedAt: session.submittedAt,
          editDeadlineAt: session.editDeadlineAt,
          canTeacherEdit: canEdit,
        }
      : null,
    roster: sortAttendanceRoster(enrollments).map((enrollment) => ({
      enrollmentId: enrollment.id,
      studentId: enrollment.student.id,
      studentCode: enrollment.student.studentCode,
      fullName: enrollment.student.fullName,
      rollNumber: enrollment.rollNumber,
      attendance: enrollment.attendances[0] ?? null,
    })),
  };
}

export async function submitAttendanceBatch(
  auth: AuthContext,
  input: SubmitAttendanceBatchInput
) {
  await assertCanAccessClassAttendance(auth, input.schoolClassId, input.academicYearId);

  if (input.date > getTodayIsoUtc()) {
    throw new AppError(
      400,
      "FUTURE_DATE_NOT_ALLOWED",
      "Cannot submit attendance for a future date"
    );
  }

  const prisma = getPrisma();
  const date = parseIsoDate(input.date);

  // Prevent duplicate submission for the same class/year/date
  const existingSession = await prisma.attendanceSession.findUnique({
    where: {
      schoolClassId_academicYearId_date: {
        schoolClassId: input.schoolClassId,
        academicYearId: input.academicYearId,
        date,
      },
    },
    select: { id: true },
  });
  if (existingSession) {
    throw new AppError(
      409,
      "ATTENDANCE_ALREADY_SUBMITTED",
      "Attendance has already been submitted for this class and date"
    );
  }

  // Deduplicate check in request payload
  const seen = new Set<string>();
  for (const entry of input.entries) {
    if (seen.has(entry.enrollmentId)) {
      throw new AppError(
        400,
        "DUPLICATE_ENROLLMENT_ENTRY",
        `Duplicate attendance entry for enrollment ${entry.enrollmentId}`
      );
    }
    seen.add(entry.enrollmentId);
  }

  // Verify every enrollment belongs to this class & academic year and is ACTIVE
  const validEnrollments = await prisma.enrollment.findMany({
    where: {
      id: { in: Array.from(seen) },
      schoolClassId: input.schoolClassId,
      academicYearId: input.academicYearId,
      status: "ACTIVE",
    },
    select: { id: true },
  });
  if (validEnrollments.length !== seen.size) {
    throw new AppError(
      400,
      "INVALID_ENROLLMENTS",
      "One or more enrollments do not belong to this active class roster"
    );
  }

  const submittedAt = new Date();
  const editDeadlineAt = new Date(submittedAt.getTime() + EDIT_WINDOW_MS);

  return prisma.$transaction(async (tx) => {
    const session = await tx.attendanceSession.create({
      data: {
        schoolClassId: input.schoolClassId,
        academicYearId: input.academicYearId,
        date,
        submittedById: auth.userId,
        submittedAt,
        editDeadlineAt,
      },
    });

    await tx.attendance.createMany({
      data: input.entries.map((entry) => ({
        sessionId: session.id,
        enrollmentId: entry.enrollmentId,
        date,
        status: entry.status,
        createdById: auth.userId,
        submittedAt,
      })),
    });

    const records = await tx.attendance.findMany({
      where: { sessionId: session.id },
      select: { id: true, enrollmentId: true, status: true, date: true },
    });

    return {
      session,
      count: records.length,
      records,
    };
  });
}

export async function updateAttendanceEntry(
  auth: AuthContext,
  attendanceId: string,
  input: UpdateAttendanceEntryInput
) {
  const prisma = getPrisma();

  const attendance = await prisma.attendance.findUnique({
    where: { id: attendanceId },
    include: {
      session: true,
    },
  });

  if (!attendance) {
    throw new AppError(404, "NOT_FOUND", "Attendance record not found");
  }

  await assertCanAccessClassAttendance(
    auth,
    attendance.session.schoolClassId,
    attendance.session.academicYearId
  );

  const { isAdminOverride } = assertCanEditAttendanceWithinWindow(
    auth,
    attendance.session.editDeadlineAt,
    new Date(),
    input.reason
  );

  if (attendance.status === input.status) {
    return attendance;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.attendance.update({
      where: { id: attendanceId },
      data: {
        status: input.status,
        updatedById: auth.userId,
      },
    });

    await tx.attendanceAuditLog.create({
      data: {
        attendanceId,
        actorId: auth.userId,
        previousStatus: attendance.status,
        newStatus: input.status,
        reason: input.reason?.trim() ?? "Edit within 30-minute class teacher window",
        isAdminOverride,
      },
    });

    return updated;
  });
}

export async function getAttendanceSummaryReport(
  auth: AuthContext,
  filters: {
    schoolClassId: string;
    academicYearId: string;
    startDate: string;
    endDate: string;
  }
) {
  await assertCanAccessClassAttendance(auth, filters.schoolClassId, filters.academicYearId);

  const prisma = getPrisma();
  const startDate = parseIsoDate(filters.startDate);
  const endDate = parseIsoDate(filters.endDate);

  const records = await prisma.attendance.findMany({
    where: {
      session: {
        schoolClassId: filters.schoolClassId,
        academicYearId: filters.academicYearId,
      },
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      enrollmentId: true,
      date: true,
      status: true,
    },
  });

  const totalsByEnrollment = new Map<
    string,
    { present: number; absent: number; total: number }
  >();
  let totalPresent = 0;
  let totalAbsent = 0;

  for (const r of records) {
    const entry = totalsByEnrollment.get(r.enrollmentId) ?? {
      present: 0,
      absent: 0,
      total: 0,
    };
    entry.total += 1;
    if (r.status === "PRESENT") {
      entry.present += 1;
      totalPresent += 1;
    } else {
      entry.absent += 1;
      totalAbsent += 1;
    }
    totalsByEnrollment.set(r.enrollmentId, entry);
  }

  const totalRecords = totalPresent + totalAbsent;

  return {
    schoolClassId: filters.schoolClassId,
    academicYearId: filters.academicYearId,
    startDate: filters.startDate,
    endDate: filters.endDate,
    totals: {
      present: totalPresent,
      absent: totalAbsent,
      total: totalRecords,
      attendancePercentage:
        totalRecords > 0 ? Number(((totalPresent / totalRecords) * 100).toFixed(2)) : null,
    },
    byEnrollment: Array.from(totalsByEnrollment.entries()).map(([enrollmentId, counts]) => ({
      enrollmentId,
      ...counts,
      attendancePercentage:
        counts.total > 0 ? Number(((counts.present / counts.total) * 100).toFixed(2)) : null,
    })),
  };
}

export async function getStudentAttendanceReport(auth: AuthContext, enrollmentId: string) {
  const prisma = getPrisma();
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      student: { select: { id: true, studentCode: true, fullName: true } },
      schoolClass: { select: { id: true, name: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
  });

  if (!enrollment) {
    throw new AppError(404, "NOT_FOUND", "Enrollment not found");
  }

  await assertCanAccessClassAttendance(auth, enrollment.schoolClassId, enrollment.academicYearId);

  const history = await prisma.attendance.findMany({
    where: { enrollmentId },
    orderBy: { date: "desc" },
    select: {
      id: true,
      date: true,
      status: true,
      submittedAt: true,
      updatedAt: true,
    },
  });

  const present = history.filter((h) => h.status === "PRESENT").length;
  const absent = history.length - present;

  return {
    enrollment: {
      id: enrollment.id,
      student: enrollment.student,
      schoolClass: enrollment.schoolClass,
      academicYear: enrollment.academicYear,
    },
    summary: {
      present,
      absent,
      total: history.length,
      attendancePercentage:
        history.length > 0 ? Number(((present / history.length) * 100).toFixed(2)) : null,
    },
    history,
  };
}
