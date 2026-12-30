import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { ExamType } from "../../generated/prisma/enums.js";
import type { AuthContext } from "../../middleware/auth.js";
import { isAdmin } from "../assignments/authorization.service.js";
import type { InitializeExamsInput } from "./exams.schema.js";

const ANNUAL_EXAM_DEFINITIONS: {
  type: ExamType;
  name: string;
  displayOrder: number;
  maxMarksPerSubject: number;
}[] = [
  { type: "TUTORIAL_1", name: "Tutorial 1", displayOrder: 1, maxMarksPerSubject: 25 },
  { type: "TUTORIAL_2", name: "Tutorial 2", displayOrder: 2, maxMarksPerSubject: 25 },
  { type: "HALF_YEARLY", name: "Half-Yearly", displayOrder: 3, maxMarksPerSubject: 100 },
  { type: "TUTORIAL_3", name: "Tutorial 3", displayOrder: 4, maxMarksPerSubject: 25 },
  { type: "TUTORIAL_4", name: "Tutorial 4", displayOrder: 5, maxMarksPerSubject: 25 },
  { type: "YEARLY", name: "Yearly", displayOrder: 6, maxMarksPerSubject: 100 },
];

export async function initializeAnnualExams(input: InitializeExamsInput) {
  const prisma = getPrisma();

  const academicYear = await prisma.academicYear.findUnique({
    where: { id: input.academicYearId },
    select: { id: true, year: true },
  });
  if (!academicYear) {
    throw new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "Academic year not found");
  }

  const subjects = await prisma.subject.findMany({
    where: {
      isActive: true,
      ...(input.schoolClassId ? { schoolClassId: input.schoolClassId } : {}),
    },
    select: { id: true, schoolClassId: true },
  });

  return prisma.$transaction(async (tx) => {
    const exams = [];
    let assessmentsCreated = 0;

    for (const def of ANNUAL_EXAM_DEFINITIONS) {
      const exam = await tx.exam.upsert({
        where: {
          academicYearId_type: {
            academicYearId: input.academicYearId,
            type: def.type,
          },
        },
        update: {
          name: def.name,
          displayOrder: def.displayOrder,
          maxMarksPerSubject: def.maxMarksPerSubject,
        },
        create: {
          academicYearId: input.academicYearId,
          type: def.type,
          name: def.name,
          displayOrder: def.displayOrder,
          maxMarksPerSubject: def.maxMarksPerSubject,
        },
      });
      exams.push(exam);

      for (const subject of subjects) {
        const existing = await tx.assessment.findUnique({
          where: {
            examId_subjectId: {
              examId: exam.id,
              subjectId: subject.id,
            },
          },
          select: { id: true },
        });
        if (!existing) {
          await tx.assessment.create({
            data: {
              examId: exam.id,
              subjectId: subject.id,
              maxMarks: def.maxMarksPerSubject,
            },
          });
          assessmentsCreated += 1;
        }
      }
    }

    return {
      academicYearId: input.academicYearId,
      examCount: exams.length,
      subjectCount: subjects.length,
      assessmentsCreated,
      exams,
    };
  });
}

export async function listExams(academicYearId: string, schoolClassId?: string) {
  const prisma = getPrisma();

  const exams = await prisma.exam.findMany({
    where: { academicYearId },
    orderBy: { displayOrder: "asc" },
    include: {
      assessments: {
        where: schoolClassId ? { subject: { schoolClassId, isActive: true } } : undefined,
        select: { id: true, maxMarks: true, status: true, subjectId: true },
      },
    },
  });

  // Dynamic exam maximum: sum of assessment maxMarks (subjectCount × perSubjectMaximum)
  return exams.map((exam) => {
    const subjectCount = exam.assessments.length;
    const dynamicTotalMaxMarks = exam.assessments.reduce((sum, a) => sum + a.maxMarks, 0);
    return {
      id: exam.id,
      academicYearId: exam.academicYearId,
      type: exam.type,
      name: exam.name,
      displayOrder: exam.displayOrder,
      maxMarksPerSubject: exam.maxMarksPerSubject,
      subjectCount,
      totalMaxMarks: dynamicTotalMaxMarks,
      assessments: exam.assessments,
    };
  });
}

export async function listAssessmentsForUser(
  auth: AuthContext,
  filters: {
    academicYearId?: string;
    schoolClassId?: string;
    examId?: string;
  },
  prisma: Pick<PrismaClient, "subjectTeacherAssignment" | "assessment"> = getPrisma()
) {
  if (isAdmin(auth)) {
    return prisma.assessment.findMany({
      where: {
        ...(filters.examId ? { examId: filters.examId } : {}),
        ...(filters.academicYearId ? { exam: { academicYearId: filters.academicYearId } } : {}),
        ...(filters.schoolClassId ? { subject: { schoolClassId: filters.schoolClassId } } : {}),
      },
      include: {
        exam: { select: { id: true, name: true, type: true, displayOrder: true, academicYearId: true } },
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
            schoolClass: { select: { id: true, name: true, displayOrder: true } },
          },
        },
      },
      orderBy: [
        { exam: { displayOrder: "asc" } },
        { subject: { schoolClass: { displayOrder: "asc" } } },
        { subject: { name: "asc" } },
      ],
    });
  }

  if (!auth.teacherId) {
    return [];
  }

  const assignments = await prisma.subjectTeacherAssignment.findMany({
    where: {
      teacherId: auth.teacherId,
      isActive: true,
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.schoolClassId ? { schoolClassId: filters.schoolClassId } : {}),
    },
    select: { subjectId: true, academicYearId: true },
  });

  if (assignments.length === 0) {
    return [];
  }

  return prisma.assessment.findMany({
    where: {
      ...(filters.examId ? { examId: filters.examId } : {}),
      OR: assignments.map((a) => ({
        subjectId: a.subjectId,
        exam: { academicYearId: a.academicYearId },
      })),
    },
    include: {
      exam: { select: { id: true, name: true, type: true, displayOrder: true, academicYearId: true } },
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
          schoolClass: { select: { id: true, name: true, displayOrder: true } },
        },
      },
    },
    orderBy: [
      { exam: { displayOrder: "asc" } },
      { subject: { schoolClass: { displayOrder: "asc" } } },
      { subject: { name: "asc" } },
    ],
  });
}
