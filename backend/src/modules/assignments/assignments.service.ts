import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type {
  AssignClassTeacherInput,
  AssignSubjectTeacherInput,
} from "./assignments.schema.js";

export async function listClassTeacherAssignments(filters: {
  academicYearId?: string;
  schoolClassId?: string;
  teacherId?: string;
}) {
  const prisma = getPrisma();
  return prisma.classTeacherAssignment.findMany({
    where: {
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.schoolClassId ? { schoolClassId: filters.schoolClassId } : {}),
      ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
    },
    include: {
      teacher: { select: { id: true, fullName: true, employeeCode: true } },
      schoolClass: { select: { id: true, name: true, displayOrder: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
    orderBy: [{ schoolClass: { displayOrder: "asc" } }, { assignedAt: "desc" }],
  });
}

export async function upsertClassTeacherAssignment(input: AssignClassTeacherInput) {
  const prisma = getPrisma();
  return prisma.classTeacherAssignment.upsert({
    where: {
      teacherId_schoolClassId_academicYearId: {
        teacherId: input.teacherId,
        schoolClassId: input.schoolClassId,
        academicYearId: input.academicYearId,
      },
    },
    update: { isActive: input.isActive },
    create: input,
    include: {
      teacher: { select: { id: true, fullName: true, employeeCode: true } },
      schoolClass: { select: { id: true, name: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
  });
}

export async function updateClassTeacherAssignmentStatus(id: string, isActive: boolean) {
  const prisma = getPrisma();
  return prisma.classTeacherAssignment.update({
    where: { id },
    data: { isActive },
  });
}

export async function listSubjectTeacherAssignments(filters: {
  academicYearId?: string;
  schoolClassId?: string;
  subjectId?: string;
  teacherId?: string;
}) {
  const prisma = getPrisma();
  return prisma.subjectTeacherAssignment.findMany({
    where: {
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.schoolClassId ? { schoolClassId: filters.schoolClassId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
    },
    include: {
      teacher: { select: { id: true, fullName: true, employeeCode: true } },
      schoolClass: { select: { id: true, name: true, displayOrder: true } },
      subject: { select: { id: true, name: true, code: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
    orderBy: [
      { schoolClass: { displayOrder: "asc" } },
      { subject: { name: "asc" } },
      { assignedAt: "desc" },
    ],
  });
}

type SubjectAssignmentDb = Pick<
  PrismaClient,
  "teacher" | "subject" | "subjectTeacherAssignment" | "exam" | "assessment"
>;
type SubjectAssignmentPrisma = SubjectAssignmentDb & Pick<PrismaClient, "$transaction">;

const EXAM_SETUP_REQUIRED_MESSAGE =
  "এই Academic Year-এর জন্য এখনো Exam Setup সম্পন্ন হয়নি, অথবা প্রয়োজনীয় Assessment নেই। Subject Teacher Assign করার আগে Exam Setup সম্পন্ন করুন।";

async function assertExamSetupComplete(
  prisma: Pick<PrismaClient, "exam" | "assessment">,
  subjectId: string,
  academicYearId: string
) {
  const exams = await prisma.exam.findMany({
    where: { academicYearId },
    select: { id: true },
  });
  if (exams.length !== 6) {
    throw new AppError(409, "EXAM_SETUP_REQUIRED", EXAM_SETUP_REQUIRED_MESSAGE);
  }

  const assessments = await prisma.assessment.findMany({
    where: {
      subjectId,
      examId: { in: exams.map((exam) => exam.id) },
    },
    select: { examId: true },
  });
  const assessmentExamIds = new Set(assessments.map((assessment) => assessment.examId));
  if (assessmentExamIds.size !== exams.length) {
    throw new AppError(409, "EXAM_SETUP_REQUIRED", EXAM_SETUP_REQUIRED_MESSAGE);
  }
}

export async function upsertSubjectTeacherAssignment(
  input: AssignSubjectTeacherInput,
  prisma: SubjectAssignmentPrisma = getPrisma()
) {

  // Never trust the teacher ID supplied by the client without resolving its profile.
  return prisma.$transaction(async (tx) => {
    const teacher = await tx.teacher.findUnique({
      where: { id: input.teacherId },
      select: { id: true, isActive: true, user: { select: { status: true } } },
    });
    if (!teacher || !teacher.isActive || teacher.user.status !== "ACTIVE") {
      throw new AppError(404, "TEACHER_NOT_FOUND", "Active teacher not found");
    }

    // Verify the subject belongs to the specified class
    const subject = await tx.subject.findUnique({
      where: { id: input.subjectId },
      select: { schoolClassId: true },
    });
    if (!subject) {
      throw new AppError(404, "SUBJECT_NOT_FOUND", "Subject not found");
    }
    if (subject.schoolClassId !== input.schoolClassId) {
      throw new AppError(
        400,
        "SUBJECT_CLASS_MISMATCH",
        "The selected subject does not belong to the specified class"
      );
    }

    const existing = await tx.subjectTeacherAssignment.findUnique({
      where: {
        teacherId_subjectId_academicYearId: {
          teacherId: input.teacherId,
          subjectId: input.subjectId,
          academicYearId: input.academicYearId,
        },
      },
      select: { isActive: true },
    });
    if (!existing || (input.isActive && !existing.isActive)) {
      await assertExamSetupComplete(tx, input.subjectId, input.academicYearId);
    }

    const assignment = await tx.subjectTeacherAssignment.upsert({
      where: {
        teacherId_subjectId_academicYearId: {
          teacherId: input.teacherId,
          subjectId: input.subjectId,
          academicYearId: input.academicYearId,
        },
      },
      update: { isActive: input.isActive, schoolClassId: input.schoolClassId },
      create: input,
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true } },
        schoolClass: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        academicYear: { select: { id: true, year: true, name: true } },
      },
    });
    return assignment;
  });
}

export async function updateSubjectTeacherAssignmentStatus(
  id: string,
  isActive: boolean,
  prisma: SubjectAssignmentPrisma = getPrisma()
) {
  return prisma.$transaction(async (tx) => {
    if (isActive) {
      const existing = await tx.subjectTeacherAssignment.findUnique({
        where: { id },
        select: {
          subjectId: true,
          academicYearId: true,
          teacher: { select: { isActive: true, user: { select: { status: true } } } },
        },
      });
      if (!existing || !existing.teacher.isActive || existing.teacher.user.status !== "ACTIVE") {
        throw new AppError(404, "TEACHER_NOT_FOUND", "Active teacher not found");
      }
      await assertExamSetupComplete(tx, existing.subjectId, existing.academicYearId);
    }

    const assignment = await tx.subjectTeacherAssignment.update({
      where: { id },
      data: { isActive },
    });
    return assignment;
  });
}
