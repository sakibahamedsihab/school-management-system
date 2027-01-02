import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { sortMarksRoster } from "../../lib/student-sort.js";
import type { AuthContext } from "../../middleware/auth.js";
import {
  assertCanAccessSubjectMarks,
  assertCanOverrideSubmittedMarks,
  isAdmin,
} from "../assignments/authorization.service.js";
import type {
  AdminOverrideMarkInput,
  AdminUnlockAssessmentInput,
  MarkEntryInput,
  SaveMarksBatchInput,
  SubmitMarksInput,
} from "./marks.schema.js";

async function loadAssessmentWithScope(assessmentId: string) {
  const prisma = getPrisma();
  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      exam: {
        select: { id: true, name: true, type: true, displayOrder: true, academicYearId: true },
      },
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
          schoolClassId: true,
          schoolClass: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!assessment) {
    throw new AppError(404, "ASSESSMENT_NOT_FOUND", "Assessment not found");
  }

  return assessment;
}

async function validateEntriesForAssessment(
  assessment: {
    maxMarks: number;
    subject: { schoolClassId: string };
    exam: { academicYearId: string };
  },
  entries: MarkEntryInput[]
): Promise<void> {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.enrollmentId)) {
      throw new AppError(
        400,
        "DUPLICATE_ENROLLMENT_ENTRY",
        `Duplicate mark entry for enrollment ${entry.enrollmentId}`
      );
    }
    seen.add(entry.enrollmentId);

    if (entry.obtainedMarks !== null && entry.obtainedMarks > assessment.maxMarks) {
      throw new AppError(
        400,
        "MARKS_OUT_OF_RANGE",
        `Marks cannot exceed ${assessment.maxMarks}`
      );
    }
  }

  const prisma = getPrisma();
  const validEnrollments = await prisma.enrollment.findMany({
    where: {
      id: { in: Array.from(seen) },
      schoolClassId: assessment.subject.schoolClassId,
      academicYearId: assessment.exam.academicYearId,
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
}

export async function getAssessmentMarksRoster(auth: AuthContext, assessmentId: string) {
  const assessment = await loadAssessmentWithScope(assessmentId);
  await assertCanAccessSubjectMarks(
    auth,
    assessment.subject.schoolClassId,
    assessment.subjectId,
    assessment.exam.academicYearId
  );

  const prisma = getPrisma();
  const enrollments = await prisma.enrollment.findMany({
    where: {
      schoolClassId: assessment.subject.schoolClassId,
      academicYearId: assessment.exam.academicYearId,
      status: "ACTIVE",
    },
    include: {
      student: { select: { id: true, studentCode: true, fullName: true } },
      marks: {
        where: { assessmentId },
        select: {
          id: true,
          obtainedMarks: true,
          status: true,
          submittedAt: true,
          updatedAt: true,
        },
      },
    },
    orderBy: [{ student: { studentCode: "asc" } }, { studentId: "asc" }],
  });

  return {
    assessment: {
      id: assessment.id,
      maxMarks: assessment.maxMarks,
      status: assessment.status,
      submittedAt: assessment.submittedAt,
      lockedAt: assessment.lockedAt,
      exam: assessment.exam,
      subject: assessment.subject,
    },
    roster: sortMarksRoster(enrollments).map((enrollment) => {
      const mark = enrollment.marks[0] ?? null;
      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student.id,
        studentCode: enrollment.student.studentCode,
        fullName: enrollment.student.fullName,
        rollNumber: enrollment.rollNumber,
        mark: mark
          ? {
              id: mark.id,
              // Preserve null as missing vs 0 as genuine zero
              obtainedMarks: mark.obtainedMarks === null ? null : Number(mark.obtainedMarks),
              status: mark.status,
              submittedAt: mark.submittedAt,
              updatedAt: mark.updatedAt,
            }
          : null,
      };
    }),
  };
}

export async function saveMarksBatch(
  auth: AuthContext,
  assessmentId: string,
  input: SaveMarksBatchInput
) {
  const assessment = await loadAssessmentWithScope(assessmentId);
  await assertCanAccessSubjectMarks(
    auth,
    assessment.subject.schoolClassId,
    assessment.subjectId,
    assessment.exam.academicYearId
  );

  if (assessment.status !== "DRAFT" && !isAdmin(auth)) {
    throw new AppError(
      403,
      "MARKS_LOCKED",
      "These marks have been submitted and are locked. Contact an Admin for audited corrections."
    );
  }

  await validateEntriesForAssessment(assessment, input.entries);

  const prisma = getPrisma();
  const saved = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const entry of input.entries) {
      const record = await tx.mark.upsert({
        where: {
          assessmentId_enrollmentId: {
            assessmentId,
            enrollmentId: entry.enrollmentId,
          },
        },
        update: {
          obtainedMarks: entry.obtainedMarks,
          updatedById: auth.userId,
        },
        create: {
          assessmentId,
          enrollmentId: entry.enrollmentId,
          obtainedMarks: entry.obtainedMarks,
          status: assessment.status === "DRAFT" ? "DRAFT" : assessment.status,
          enteredById: auth.userId,
        },
        select: {
          id: true,
          enrollmentId: true,
          obtainedMarks: true,
          status: true,
        },
      });
      results.push({
        ...record,
        obtainedMarks: record.obtainedMarks === null ? null : Number(record.obtainedMarks),
      });
    }
    return results;
  });

  return {
    assessmentId,
    savedCount: saved.length,
    marks: saved,
  };
}

export async function submitAndLockMarks(
  auth: AuthContext,
  assessmentId: string,
  input: SubmitMarksInput = { allowMissing: true }
) {
  const assessment = await loadAssessmentWithScope(assessmentId);
  await assertCanAccessSubjectMarks(
    auth,
    assessment.subject.schoolClassId,
    assessment.subjectId,
    assessment.exam.academicYearId
  );

  if (assessment.status !== "DRAFT") {
    throw new AppError(409, "ALREADY_SUBMITTED", "Assessment marks are already submitted and locked");
  }

  // Validate any unsaved entries passed with the submit request
  if (input.entries && input.entries.length > 0) {
    await validateEntriesForAssessment(assessment, input.entries);
  }

  const now = new Date();
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    // Atomically save any unsaved entries before locking so marks are NEVER lost
    if (input.entries && input.entries.length > 0) {
      for (const entry of input.entries) {
        await tx.mark.upsert({
          where: {
            assessmentId_enrollmentId: {
              assessmentId,
              enrollmentId: entry.enrollmentId,
            },
          },
          update: {
            obtainedMarks: entry.obtainedMarks,
            updatedById: auth.userId,
          },
          create: {
            assessmentId,
            enrollmentId: entry.enrollmentId,
            obtainedMarks: entry.obtainedMarks,
            status: "DRAFT",
            enteredById: auth.userId,
          },
        });
      }
    }

    // Prevent locking an empty sheet (0 entered marks)
    const enteredCount = await tx.mark.count({
      where: {
        assessmentId,
        obtainedMarks: { not: null },
      },
    });
    if (enteredCount === 0) {
      throw new AppError(
        400,
        "NO_MARKS_ENTERED",
        "Cannot lock an empty sheet. Please enter at least one student mark first."
      );
    }

    if (!input.allowMissing) {
      const activeCount = await tx.enrollment.count({
        where: {
          schoolClassId: assessment.subject.schoolClassId,
          academicYearId: assessment.exam.academicYearId,
          status: "ACTIVE",
        },
      });
      if (enteredCount < activeCount) {
        throw new AppError(
          400,
          "MISSING_MARKS",
          `Cannot lock with ${activeCount - enteredCount} missing mark(s).`
        );
      }
    }

    await tx.mark.updateMany({
      where: { assessmentId },
      data: {
        status: "LOCKED",
        submittedById: auth.userId,
        submittedAt: now,
      },
    });

    const lockedAssessment = await tx.assessment.update({
      where: { id: assessmentId },
      data: {
        status: "LOCKED",
        submittedAt: now,
        lockedAt: now,
      },
    });

    return {
      assessmentId: lockedAssessment.id,
      status: lockedAssessment.status,
      enteredCount,
      submittedAt: lockedAssessment.submittedAt,
      lockedAt: lockedAssessment.lockedAt,
    };
  });
}

export async function adminUnlockAssessment(
  auth: AuthContext,
  assessmentId: string,
  input: AdminUnlockAssessmentInput
) {
  assertCanOverrideSubmittedMarks(auth, input.reason);

  const assessment = await loadAssessmentWithScope(assessmentId);
  if (assessment.status === "DRAFT") {
    throw new AppError(409, "ALREADY_DRAFT", "Assessment is already unlocked for editing");
  }

  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.assessment.update({
      where: { id: assessmentId },
      data: {
        status: "DRAFT",
        lockedAt: null,
      },
    });

    await tx.mark.updateMany({
      where: { assessmentId },
      data: {
        status: "DRAFT",
        updatedById: auth.userId,
      },
    });

    return {
      assessmentId: updated.id,
      status: updated.status,
      reason: input.reason,
      unlockedBy: auth.userId,
      unlockedAt: new Date().toISOString(),
    };
  });
}

export async function adminOverrideMark(
  auth: AuthContext,
  markId: string,
  input: AdminOverrideMarkInput
) {
  assertCanOverrideSubmittedMarks(auth, input.reason);

  const prisma = getPrisma();
  const mark = await prisma.mark.findUnique({
    where: { id: markId },
    include: { assessment: true },
  });

  if (!mark) {
    throw new AppError(404, "MARK_NOT_FOUND", "Mark record not found");
  }

  if (input.obtainedMarks !== null && input.obtainedMarks > mark.assessment.maxMarks) {
    throw new AppError(
      400,
      "MARKS_OUT_OF_RANGE",
      `Marks cannot exceed ${mark.assessment.maxMarks}`
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.mark.update({
      where: { id: markId },
      data: {
        obtainedMarks: input.obtainedMarks,
        updatedById: auth.userId,
      },
    });

    await tx.markAuditLog.create({
      data: {
        markId,
        actorId: auth.userId,
        previousValue: mark.obtainedMarks,
        newValue: input.obtainedMarks,
        reason: input.reason,
        isAdminOverride: true,
      },
    });

    return {
      id: updated.id,
      assessmentId: updated.assessmentId,
      enrollmentId: updated.enrollmentId,
      previousValue: mark.obtainedMarks === null ? null : Number(mark.obtainedMarks),
      obtainedMarks: updated.obtainedMarks === null ? null : Number(updated.obtainedMarks),
      status: updated.status,
    };
  });
}
