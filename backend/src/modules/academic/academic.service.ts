import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import type {
  CreateAcademicYearInput,
  CreateClassInput,
  CreateSubjectInput,
  UpdateAcademicYearInput,
  UpdateClassInput,
  UpdateSubjectInput,
} from "./academic.schema.js";

// Academic Years (strictly January–December)
export async function listAcademicYears() {
  const prisma = getPrisma();
  return prisma.academicYear.findMany({
    orderBy: { year: "desc" },
  });
}

export async function createAcademicYear(input: CreateAcademicYearInput) {
  const prisma = getPrisma();

  const existing = await prisma.academicYear.findUnique({
    where: { year: input.year },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(409, "DUPLICATE_ACADEMIC_YEAR", `Academic year ${input.year} already exists`);
  }

  const startDate = new Date(`${input.year}-01-01T00:00:00.000Z`);
  const endDate = new Date(`${input.year}-12-31T00:00:00.000Z`);
  const name = input.name ?? String(input.year);

  return prisma.$transaction(async (tx) => {
    if (input.isActive) {
      await tx.academicYear.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
    }

    return tx.academicYear.create({
      data: {
        year: input.year,
        name,
        startDate,
        endDate,
        isActive: input.isActive,
      },
    });
  });
}

export async function updateAcademicYear(id: string, input: UpdateAcademicYearInput) {
  const prisma = getPrisma();

  const existing = await prisma.academicYear.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Academic year not found");
  }

  return prisma.$transaction(async (tx) => {
    if (input.isActive === true) {
      await tx.academicYear.updateMany({
        where: { isActive: true, id: { not: id } },
        data: { isActive: false },
      });
    }

    return tx.academicYear.update({
      where: { id },
      data: input,
    });
  });
}

// School Classes (no sections)
export async function listClasses(includeInactive = false) {
  const prisma = getPrisma();
  return prisma.schoolClass.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: { displayOrder: "asc" },
    include: {
      _count: {
        select: {
          subjects: { where: { isActive: true } },
        },
      },
    },
  });
}

export async function createClass(input: CreateClassInput) {
  const prisma = getPrisma();
  return prisma.schoolClass.create({ data: input });
}

export async function updateClass(id: string, input: UpdateClassInput) {
  const prisma = getPrisma();
  const existing = await prisma.schoolClass.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "School class not found");
  }
  return prisma.schoolClass.update({ where: { id }, data: input });
}

// Subjects (data-driven per class; no hard-coded subject count)
export async function listSubjects(schoolClassId?: string, includeInactive = false) {
  const prisma = getPrisma();
  return prisma.subject.findMany({
    where: {
      ...(schoolClassId ? { schoolClassId } : {}),
      ...(includeInactive ? {} : { isActive: true }),
    },
    include: {
      schoolClass: {
        select: { id: true, name: true, code: true, displayOrder: true },
      },
    },
    orderBy: [{ schoolClass: { displayOrder: "asc" } }, { displayOrder: "asc" }, { name: "asc" }],
  });
}

export async function createSubject(input: CreateSubjectInput) {
  const prisma = getPrisma();
  const schoolClass = await prisma.schoolClass.findUnique({
    where: { id: input.schoolClassId },
    select: { id: true },
  });
  if (!schoolClass) {
    throw new AppError(404, "CLASS_NOT_FOUND", "School class not found");
  }

  return prisma.subject.create({
    data: input,
    include: {
      schoolClass: {
        select: { id: true, name: true, code: true, displayOrder: true },
      },
    },
  });
}

export async function updateSubject(id: string, input: UpdateSubjectInput) {
  const prisma = getPrisma();
  const existing = await prisma.subject.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Subject not found");
  }
  return prisma.subject.update({
    where: { id },
    data: input,
    include: {
      schoolClass: {
        select: { id: true, name: true, code: true, displayOrder: true },
      },
    },
  });
}
