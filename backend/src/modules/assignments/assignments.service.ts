import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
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

export async function upsertSubjectTeacherAssignment(input: AssignSubjectTeacherInput) {
  const prisma = getPrisma();

  // Verify the subject belongs to the specified class
  const subject = await prisma.subject.findUnique({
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

  return prisma.subjectTeacherAssignment.upsert({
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
}

export async function updateSubjectTeacherAssignmentStatus(id: string, isActive: boolean) {
  const prisma = getPrisma();
  return prisma.subjectTeacherAssignment.update({
    where: { id },
    data: { isActive },
  });
}
