import { AppError } from "../../lib/errors.js";
import { verifyPassword } from "../../lib/password.js";
import { getPrisma } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import type {
  ActivateAcademicYearInput,
  CreateAcademicYearInput,
  CreateClassInput,
  CreateSubjectInput,
  UpdateAcademicYearInput,
  UpdateClassInput,
  UpdateSubjectInput,
} from "./academic.schema.js";

type ActivateAcademicYearPrisma = Pick<PrismaClient, "academicYear" | "user" | "$transaction">;

// Academic Years (strictly January–December)
export async function listAcademicYears() {
  const prisma = getPrisma();
  return prisma.academicYear.findMany({
    orderBy: { year: "desc" },
  });
}

export async function createAcademicYear(input: CreateAcademicYearInput) {
  const prisma = getPrisma();

  if (input.isActive) {
    throw new AppError(400, "PASSWORD_CONFIRMATION_REQUIRED", "Current Academic Year পরিবর্তন করতে Admin password confirmation প্রয়োজন।");
  }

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

  return prisma.academicYear.create({
    data: {
      year: input.year,
      name,
      startDate,
      endDate,
      isActive: input.isActive,
    },
  });
}

export async function updateAcademicYear(id: string, input: UpdateAcademicYearInput) {
  const prisma = getPrisma();

  if (input.isActive !== undefined) {
    throw new AppError(400, "PASSWORD_CONFIRMATION_REQUIRED", "Current Academic Year পরিবর্তনের জন্য password-confirmed activation ব্যবহার করুন।");
  }

  const existing = await prisma.academicYear.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Academic year not found");
  }

  return prisma.academicYear.update({ where: { id }, data: input });
}

export async function activateAcademicYear(
  auth: AuthContext,
  id: string,
  input: ActivateAcademicYearInput,
  prisma: ActivateAcademicYearPrisma = getPrisma()
) {
  if (!auth.roles.includes("ADMIN")) {
    throw new AppError(403, "FORBIDDEN", "শুধু Admin Current Academic Year পরিবর্তন করতে পারবেন।");
  }

  const admin = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: { id: true, passwordHash: true, status: true },
  });
  if (!admin || admin.status !== "ACTIVE") {
    throw new AppError(401, "UNAUTHORIZED", "Admin account পাওয়া যায়নি বা active নয়।");
  }
  if (!(await verifyPassword(input.adminPassword, admin.passwordHash))) {
    throw new AppError(403, "INVALID_ADMIN_PASSWORD", "Admin password সঠিক নয়; Current Academic Year পরিবর্তন করা হয়নি।");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const year = await tx.academicYear.findUnique({ where: { id }, select: { id: true, year: true, name: true } });
      if (!year) throw new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "নির্বাচিত Academic Year পাওয়া যায়নি।");

      await tx.academicYear.updateMany({ where: { isActive: true }, data: { isActive: false } });
      return tx.academicYear.update({ where: { id }, data: { isActive: true } });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2034") {
      throw new AppError(409, "ACADEMIC_YEAR_SWITCH_CONFLICT", "একই সময়ে আরেকটি Current Academic Year পরিবর্তনের request হয়েছে। আবার চেষ্টা করুন।");
    }
    throw error;
  }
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
