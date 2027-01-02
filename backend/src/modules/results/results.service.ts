import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { compareStudentIds } from "../../lib/student-sort.js";
import type { AuthContext } from "../../middleware/auth.js";
import {
  assignMeritPositions,
  calculateStudentResult,
  type GradingPolicyInput,
  type SubjectAssessmentInput,
} from "./results.calculator.js";
import type { PublishResultInput } from "./results.schema.js";

async function loadGradingPolicy(
  gradingPolicyId: string | undefined,
  schoolClassId: string
): Promise<GradingPolicyInput | null> {
  const prisma = getPrisma();

  const policy = gradingPolicyId
    ? await prisma.gradingPolicy.findUnique({
        where: { id: gradingPolicyId },
        include: { bands: { orderBy: { displayOrder: "asc" } } },
      })
    : await prisma.gradingPolicy.findFirst({
        where: {
          isActive: true,
          isConfirmed: true,
          OR: [{ schoolClassId }, { schoolClassId: null }],
        },
        include: { bands: { orderBy: { displayOrder: "asc" } } },
        orderBy: { schoolClassId: "desc" },
      });

  if (!policy) {
    return null;
  }

  return {
    id: policy.id,
    name: policy.name,
    isConfirmed: policy.isConfirmed,
    bands: policy.bands.map((b) => ({
      letterGrade: b.letterGrade,
      gradePoint: Number(b.gradePoint),
      minPercentage: Number(b.minPercentage),
      maxPercentage: Number(b.maxPercentage),
      isPassing: b.isPassing,
    })),
  };
}

export async function calculateEnrollmentResultPreview(
  enrollmentId: string,
  gradingPolicyId?: string
) {
  const prisma = getPrisma();

  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      student: { select: { id: true, studentCode: true, fullName: true } },
      schoolClass: {
        select: {
          id: true,
          name: true,
          subjects: {
            where: { isActive: true },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: { id: true, name: true, code: true },
          },
        },
      },
      academicYear: { select: { id: true, year: true, name: true } },
    },
  });

  if (!enrollment) {
    throw new AppError(404, "ENROLLMENT_NOT_FOUND", "Enrollment not found");
  }

  const assessments = await prisma.assessment.findMany({
    where: {
      exam: { academicYearId: enrollment.academicYearId },
      subject: { schoolClassId: enrollment.schoolClassId, isActive: true },
    },
    include: {
      exam: { select: { type: true } },
      marks: {
        where: { enrollmentId: enrollment.id },
        select: { obtainedMarks: true },
      },
    },
  });

  const subjectsInput: SubjectAssessmentInput[] = enrollment.schoolClass.subjects.map((subject) => {
    const subjectAssessments = assessments
      .filter((a) => a.subjectId === subject.id)
      .map((a) => ({
        examType: a.exam.type,
        maxMarks: a.maxMarks,
        obtainedMarks:
          a.marks[0] && a.marks[0].obtainedMarks !== null
            ? Number(a.marks[0].obtainedMarks)
            : null,
      }));

    return {
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      assessments: subjectAssessments,
    };
  });

  const policy = await loadGradingPolicy(gradingPolicyId, enrollment.schoolClassId);
  const computed = calculateStudentResult(subjectsInput, policy);

  return {
    enrollment: {
      id: enrollment.id,
      rollNumber: enrollment.rollNumber,
      student: enrollment.student,
      schoolClass: { id: enrollment.schoolClass.id, name: enrollment.schoolClass.name },
      academicYear: enrollment.academicYear,
    },
    result: computed,
  };
}

export async function publishEnrollmentResult(auth: AuthContext, input: PublishResultInput) {
  const preview = await calculateEnrollmentResultPreview(
    input.enrollmentId,
    input.gradingPolicyId
  );

  if (preview.result.isIncomplete && !input.allowIncomplete) {
    throw new AppError(
      400,
      "INCOMPLETE_MARKS",
      `Cannot publish result with ${preview.result.missingEntriesCount} missing mark entries`
    );
  }

  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const latest = await tx.publishedResult.findFirst({
      where: { enrollmentId: input.enrollmentId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const nextVersion = (latest?.version ?? 0) + 1;

    await tx.publishedResult.updateMany({
      where: { enrollmentId: input.enrollmentId, status: "PUBLISHED" },
      data: { status: "SUPERSEDED" },
    });

    const snapshotJson = preview as unknown as Prisma.InputJsonValue;

    return tx.publishedResult.create({
      data: {
        enrollmentId: input.enrollmentId,
        academicYearId: preview.enrollment.academicYear.id,
        gradingPolicyId: preview.result.gradingPolicyApplied?.id ?? null,
        version: nextVersion,
        status: "PUBLISHED",
        totalObtainedMarks: preview.result.totalObtainedMarks,
        totalMaxMarks: preview.result.totalMaxMarks,
        percentage: preview.result.percentage,
        overallLetterGrade: preview.result.overallLetterGrade,
        overallGpa: preview.result.overallGpa,
        hasFailedSubject: preview.result.hasFailedSubject,
        isIncomplete: preview.result.isIncomplete,
        meritPosition: preview.result.meritPosition,
        snapshotJson,
        publishedById: auth.userId,
        publishedAt: new Date(),
      },
    });
  });
}

export async function listPublishedResults(filters: {
  academicYearId?: string;
  schoolClassId?: string;
  enrollmentId?: string;
}) {
  const prisma = getPrisma();
  const rows = await prisma.publishedResult.findMany({
    where: {
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.enrollmentId ? { enrollmentId: filters.enrollmentId } : {}),
      ...(filters.schoolClassId
        ? { enrollment: { schoolClassId: filters.schoolClassId } }
        : {}),
    },
    orderBy: [{ enrollmentId: "asc" }, { version: "desc" }],
    include: {
      enrollment: {
        select: {
          id: true,
          rollNumber: true,
          student: { select: { id: true, studentCode: true, fullName: true } },
          schoolClass: { select: { id: true, name: true } },
        },
      },
      academicYear: { select: { id: true, year: true, name: true } },
    },
  });
  return rows.sort((a, b) => compareStudentIds(a.enrollment.student, b.enrollment.student) || b.version - a.version);
}

export async function recalculateClassMeritPositions(
  schoolClassId: string,
  academicYearId: string
) {
  const prisma = getPrisma();
  const published = await prisma.publishedResult.findMany({
    where: {
      academicYearId,
      status: "PUBLISHED",
      enrollment: { schoolClassId },
    },
    select: {
      id: true,
      totalObtainedMarks: true,
    },
  });

  if (published.length === 0) {
    return { updatedCount: 0, ranks: [] };
  }

  const ranks = assignMeritPositions(
    published.map((item) => ({
      id: item.id,
      totalObtainedMarks: Number(item.totalObtainedMarks),
    }))
  );

  await prisma.$transaction(
    published.map((item) =>
      prisma.publishedResult.update({
        where: { id: item.id },
        data: { meritPosition: ranks.get(item.id) ?? null },
      })
    )
  );

  return {
    updatedCount: published.length,
    ranks: Array.from(ranks.entries()).map(([publishedResultId, meritPosition]) => ({
      publishedResultId,
      meritPosition,
    })),
  };
}
