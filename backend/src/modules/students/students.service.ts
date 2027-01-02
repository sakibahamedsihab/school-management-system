import { AppError } from "../../lib/errors.js";
import { buildPaginatedResult, type PaginationParams } from "../../lib/pagination.js";
import { verifyPassword } from "../../lib/password.js";
import { getPrisma } from "../../lib/prisma.js";
import { compareStudentIds, sortByStudentId } from "../../lib/student-sort.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import type {
  CreateEnrollmentInput,
  CreateStudentInput,
  PromoteStudentInput,
  UpdateStudentInput,
} from "./students.schema.js";

function toDateOrUndefined(value: string | undefined): Date | undefined {
  return value ? new Date(`${value}T00:00:00.000Z`) : undefined;
}

function toDateOrNullOrUndefined(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

type StudentCreationPrisma = Pick<
  PrismaClient,
  "student" | "schoolClass" | "academicYear" | "$transaction"
>;
type EnrollmentPrisma = Pick<PrismaClient, "enrollment" | "academicYear" | "$transaction">;
type PromotionPrisma = Pick<
  PrismaClient,
  "enrollment" | "academicYear" | "schoolClass" | "$transaction"
>;
type PromotionPreviewPrisma = Pick<PrismaClient, "enrollment" | "academicYear" | "schoolClass">;
type StudentListPrisma = Pick<PrismaClient, "student">;
type EnrollmentListPrisma = Pick<PrismaClient, "enrollment">;

const CLASS_PROGRESSION_CODES = [
  "PLAY",
  "NURSERY",
  "CLASS_1",
  "CLASS_2",
  "CLASS_3",
  "CLASS_4",
  "CLASS_5",
  "CLASS_6",
  "CLASS_7",
  "CLASS_8",
  "CLASS_9",
  "CLASS_10",
] as const;

function prismaUniqueTarget(error: unknown): string[] {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P2002") {
    return [];
  }
  if (!("meta" in error) || !error.meta || typeof error.meta !== "object" || !("target" in error.meta)) {
    return [];
  }
  const target = error.meta.target;
  if (Array.isArray(target)) return target.map(String);
  return typeof target === "string" ? [target] : [];
}

function throwEnrollmentUniqueConflict(error: unknown, fallbackCode: string): never {
  const target = prismaUniqueTarget(error);
  if (target.length === 0) throw error;

  if (target.some((field) => field.includes("rollNumber"))) {
    throw new AppError(409, "ROLL_NUMBER_ALREADY_USED", "This roll number is already used in the target class and academic year");
  }
  throw new AppError(409, fallbackCode, "Student already has an enrollment in the target academic year");
}

export async function listStudents(
  params: PaginationParams,
  filters: {
    search?: string;
    schoolClassId?: string;
    academicYearId?: string;
    isActive?: boolean;
  },
  prisma: StudentListPrisma = getPrisma()
) {
  const where = {
    ...(filters.isActive !== undefined ? { isActive: filters.isActive } : {}),
    ...(filters.search
      ? {
          OR: [
            { fullName: { contains: filters.search, mode: "insensitive" as const } },
            { studentCode: { contains: filters.search, mode: "insensitive" as const } },
            { guardianPhone: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(filters.schoolClassId || filters.academicYearId
      ? {
          enrollments: {
            some: {
              ...(filters.schoolClassId ? { schoolClassId: filters.schoolClassId } : {}),
              ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
            },
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.student.findMany({
      where,
      include: {
        enrollments: {
          orderBy: { academicYear: { year: "desc" } },
          include: {
            schoolClass: { select: { id: true, name: true, code: true } },
            academicYear: { select: { id: true, year: true, name: true } },
          },
        },
      },
    }),
    prisma.student.count({ where }),
  ]);
  return buildPaginatedResult(sortByStudentId(items).slice(params.skip, params.skip + params.take), total, params);
}

export async function getStudentById(id: string) {
  const prisma = getPrisma();
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      enrollments: {
        orderBy: { academicYear: { year: "desc" } },
        include: {
          schoolClass: { select: { id: true, name: true, code: true, displayOrder: true } },
          academicYear: { select: { id: true, year: true, name: true } },
        },
      },
    },
  });

  if (!student) {
    throw new AppError(404, "NOT_FOUND", "Student not found");
  }

  return student;
}

export async function createStudent(
  input: CreateStudentInput,
  prisma: StudentCreationPrisma = getPrisma()
) {
  const existing = await prisma.student.findUnique({
    where: { studentCode: input.studentCode },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      409,
      "DUPLICATE_STUDENT_CODE",
      `Student ID "${input.studentCode}" already exists`
    );
  }

  const schoolClass = await prisma.schoolClass.findUnique({
    where: { id: input.schoolClassId },
    select: { id: true, name: true, isActive: true },
  });
  if (!schoolClass || !schoolClass.isActive) {
    throw new AppError(404, "CLASS_NOT_FOUND", "Selected class was not found");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const academicYear = await tx.academicYear.findFirst({
        where: { isActive: true },
        orderBy: { year: "desc" },
        select: { id: true, name: true, year: true },
      });
      if (!academicYear) {
        throw new AppError(400, "NO_ACTIVE_ACADEMIC_YEAR", "কোনো Current Academic Year সক্রিয় নেই। নতুন Student ভর্তি করার আগে Academic Year সক্রিয় করুন।");
      }

      const student = await tx.student.create({
        data: {
          studentCode: input.studentCode,
          fullName: input.fullName,
          dateOfBirth: toDateOrUndefined(input.dateOfBirth),
          gender: input.gender,
          guardianName: input.guardianName,
          guardianPhone: input.guardianPhone,
          address: input.address,
          admissionDate: toDateOrUndefined(input.admissionDate),
        },
      });

      await tx.enrollment.create({
        data: {
          studentId: student.id,
          schoolClassId: schoolClass.id,
          academicYearId: academicYear.id,
          rollNumber: input.rollNumber,
          status: "ACTIVE",
        },
      });

      return tx.student.findUniqueOrThrow({
        where: { id: student.id },
        include: {
          enrollments: {
            orderBy: { academicYear: { year: "desc" } },
            include: {
              schoolClass: { select: { id: true, name: true, code: true } },
              academicYear: { select: { id: true, year: true, name: true } },
            },
          },
        },
      });
    });
  } catch (error) {
    const target = prismaUniqueTarget(error);
    if (target.some((field) => field.includes("studentCode"))) {
      throw new AppError(409, "DUPLICATE_STUDENT_CODE", `Student ID "${input.studentCode}" already exists`);
    }
    throwEnrollmentUniqueConflict(error, "ALREADY_ENROLLED");
  }
}

export async function updateStudent(id: string, input: UpdateStudentInput) {
  const prisma = getPrisma();
  const existing = await prisma.student.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Student not found");
  }

  if (input.studentCode !== undefined && input.studentCode !== existing.studentCode) {
    const duplicate = await prisma.student.findUnique({
      where: { studentCode: input.studentCode },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== id) {
      throw new AppError(
        409,
        "DUPLICATE_STUDENT_CODE",
        `Student ID "${input.studentCode}" already exists`
      );
    }
  }

  return prisma.student.update({
    where: { id },
    data: {
      ...input,
      dateOfBirth: toDateOrNullOrUndefined(input.dateOfBirth),
      admissionDate: toDateOrNullOrUndefined(input.admissionDate),
    },
    include: {
      enrollments: {
        orderBy: { academicYear: { year: "desc" } },
        include: {
          schoolClass: { select: { id: true, name: true, code: true } },
          academicYear: { select: { id: true, year: true, name: true } },
        },
      },
    },
  });
}

export async function deleteStudentWithPasswordVerification(
  auth: AuthContext,
  studentId: string,
  adminPassword: string
) {
  if (!auth.roles.includes("ADMIN")) {
    throw new AppError(403, "FORBIDDEN", "Only an Admin can delete students");
  }

  const prisma = getPrisma();

  // Reuse existing bcrypt password verification against stored password hash
  const adminUser = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: { id: true, passwordHash: true, status: true },
  });

  if (!adminUser || adminUser.status !== "ACTIVE") {
    throw new AppError(401, "UNAUTHORIZED", "Admin account not found or inactive");
  }

  const isPasswordValid = await verifyPassword(adminPassword, adminUser.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(
      403,
      "INVALID_ADMIN_PASSWORD",
      "Incorrect admin password. Student was not deleted."
    );
  }

  return prisma.$transaction(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        studentCode: true,
        fullName: true,
        enrollments: {
          select: {
            id: true,
            _count: {
              select: {
                attendances: true,
                marks: true,
                publishedResults: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      throw new AppError(404, "NOT_FOUND", "Student not found");
    }

    let attendanceCount = 0;
    let marksCount = 0;
    let publishedResultsCount = 0;

    for (const enrollment of student.enrollments) {
      attendanceCount += enrollment._count.attendances;
      marksCount += enrollment._count.marks;
      publishedResultsCount += enrollment._count.publishedResults;
    }

    // Never cascade delete historical academic records
    if (attendanceCount > 0 || marksCount > 0 || publishedResultsCount > 0) {
      const parts: string[] = [];
      if (attendanceCount > 0) parts.push(`${attendanceCount} attendance`);
      if (marksCount > 0) parts.push(`${marksCount} marks`);
      if (publishedResultsCount > 0) parts.push(`${publishedResultsCount} published results`);
      throw new AppError(
        409,
        "STUDENT_HAS_RELATED_RECORDS",
        `Cannot delete "${student.fullName}" because related records exist (${parts.join(", ")}). Historical academic records are protected.`
      );
    }

    if (student.enrollments.length > 0) {
      await tx.enrollment.deleteMany({
        where: { studentId: student.id },
      });
    }

    await tx.student.delete({
      where: { id: student.id },
    });

    return {
      deleted: true,
      studentId: student.id,
      studentCode: student.studentCode,
      fullName: student.fullName,
    };
  });
}

export async function listEnrollments(filters: {
  academicYearId?: string;
  schoolClassId?: string;
  studentId?: string;
}, prisma: EnrollmentListPrisma = getPrisma()) {
  const rows = await prisma.enrollment.findMany({
    where: {
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.schoolClassId ? { schoolClassId: filters.schoolClassId } : {}),
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
    },
    include: {
      student: { select: { id: true, studentCode: true, fullName: true, isActive: true } },
      schoolClass: { select: { id: true, name: true, displayOrder: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
    orderBy: [{ student: { studentCode: "asc" } }, { studentId: "asc" }],
  });
  return rows.sort((a, b) => compareStudentIds(a.student, b.student));
}

export async function createEnrollment(
  input: CreateEnrollmentInput,
  prisma: EnrollmentPrisma = getPrisma()
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const academicYear = await tx.academicYear.findFirst({
        where: { isActive: true },
        orderBy: { year: "desc" },
        select: { id: true, year: true, name: true },
      });
      if (!academicYear) {
        throw new AppError(400, "NO_ACTIVE_ACADEMIC_YEAR", "কোনো Current Academic Year সক্রিয় নেই। Enrollment তৈরি করার আগে Academic Year সক্রিয় করুন।");
      }

      const existing = await tx.enrollment.findUnique({
        where: {
          studentId_academicYearId: {
            studentId: input.studentId,
            academicYearId: academicYear.id,
          },
        },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(
          409,
          "ALREADY_ENROLLED",
          "Student is already enrolled in this academic year"
        );
      }

      return tx.enrollment.create({
        data: { ...input, academicYearId: academicYear.id },
        include: {
          student: { select: { id: true, studentCode: true, fullName: true } },
          schoolClass: { select: { id: true, name: true } },
          academicYear: { select: { id: true, year: true, name: true } },
        },
      });
    });
  } catch (error) {
    throwEnrollmentUniqueConflict(error, "ALREADY_ENROLLED");
  }
}

export async function getPromotionPreview(
  fromAcademicYearId: string,
  toAcademicYearId: string,
  prisma: PromotionPreviewPrisma = getPrisma()
) {
  const years = await prisma.academicYear.findMany({
    where: { id: { in: [fromAcademicYearId, toAcademicYearId] } },
    select: { id: true, year: true, name: true },
  });
  const sourceYear = years.find((year) => year.id === fromAcademicYearId);
  const targetYear = years.find((year) => year.id === toAcademicYearId);
  if (!sourceYear || !targetYear) {
    throw new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "Source or target academic year not found");
  }
  if (targetYear.year !== sourceYear.year + 1) {
    throw new AppError(400, "INVALID_ACADEMIC_YEAR", "Target academic year must be the year immediately after the source year");
  }

  const sourceEnrollments = await prisma.enrollment.findMany({
    where: { academicYearId: sourceYear.id, status: "ACTIVE" },
    include: {
      student: { select: { id: true, studentCode: true, fullName: true } },
      schoolClass: { select: { id: true, name: true, code: true, displayOrder: true } },
    },
    orderBy: [{ schoolClass: { displayOrder: "asc" } }, { student: { studentCode: "asc" } }, { studentId: "asc" }],
  });
  const studentIds = sourceEnrollments.map((enrollment) => enrollment.studentId);
  const [targetEnrollments, activeClasses] = await Promise.all([
    prisma.enrollment.findMany({
      where: { academicYearId: targetYear.id, studentId: { in: studentIds } },
      select: { studentId: true },
    }),
    prisma.schoolClass.findMany({
      where: { code: { in: [...CLASS_PROGRESSION_CODES] }, isActive: true },
      select: { id: true, name: true, code: true },
    }),
  ]);
  const alreadyEnrolled = new Set(targetEnrollments.map((enrollment) => enrollment.studentId));
  const classesByCode = new Map(activeClasses.map((schoolClass) => [schoolClass.code, schoolClass]));

  return {
    sourceAcademicYear: sourceYear,
    targetAcademicYear: targetYear,
    items: [...sourceEnrollments].sort((a, b) =>
      a.schoolClass.displayOrder - b.schoolClass.displayOrder || compareStudentIds(a.student, b.student)
    ).map((enrollment) => {
      if (alreadyEnrolled.has(enrollment.studentId)) {
        return {
          sourceEnrollment: enrollment,
          action: "PROMOTE" as const,
          targetClass: null,
          canProcess: false,
          errorCode: "TARGET_ALREADY_ENROLLED" as const,
        };
      }
      if (enrollment.schoolClass.code === "CLASS_10") {
        return {
          sourceEnrollment: enrollment,
          action: "GRADUATE" as const,
          targetClass: null,
          canProcess: true,
          errorCode: null,
        };
      }
      const sourceIndex = CLASS_PROGRESSION_CODES.indexOf(
        enrollment.schoolClass.code as (typeof CLASS_PROGRESSION_CODES)[number]
      );
      const expectedCode = sourceIndex >= 0 ? CLASS_PROGRESSION_CODES[sourceIndex + 1] : undefined;
      const targetClass = expectedCode ? classesByCode.get(expectedCode) ?? null : null;
      return {
        sourceEnrollment: enrollment,
        action: "PROMOTE" as const,
        targetClass,
        canProcess: targetClass !== null,
        errorCode: targetClass ? null : "CLASS_PROGRESSION_UNAVAILABLE" as const,
      };
    }),
  };
}

export async function promoteStudent(
  input: PromoteStudentInput,
  prisma: PromotionPrisma = getPrisma()
) {
  const action = input.action ?? "PROMOTE";

  try {
    return await prisma.$transaction(async (tx) => {
      const source = await tx.enrollment.findUnique({
        where: { id: input.fromEnrollmentId },
        include: { academicYear: true, schoolClass: true },
      });
      if (!source) {
        throw new AppError(404, "ENROLLMENT_NOT_FOUND", "Source enrollment not found");
      }
      if (source.status !== "ACTIVE") {
        throw new AppError(409, "ENROLLMENT_NOT_ACTIVE", "This enrollment was already processed or is not active");
      }

      const targetYear = await tx.academicYear.findUnique({
        where: { id: input.toAcademicYearId },
        select: { id: true, year: true, name: true },
      });
      if (!targetYear) {
        throw new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "Target academic year not found");
      }
      if (targetYear.year !== source.academicYear.year + 1) {
        throw new AppError(400, "INVALID_ACADEMIC_YEAR", "Target academic year must be the year immediately after the source year");
      }

      let targetClassId: string | undefined;
      if (action === "GRADUATE") {
        if (source.schoolClass.code !== "CLASS_10") {
          throw new AppError(400, "GRADUATION_NOT_ALLOWED", "Only a Class 10 enrollment can be graduated");
        }
      } else {
        if (!input.toSchoolClassId) {
          throw new AppError(400, "TARGET_CLASS_REQUIRED", "Target class is required for promotion or retention");
        }
        const targetClass = await tx.schoolClass.findUnique({
          where: { id: input.toSchoolClassId },
          select: { id: true, code: true, isActive: true },
        });
        if (!targetClass || !targetClass.isActive) {
          throw new AppError(404, "TARGET_CLASS_NOT_FOUND", "Active target class not found");
        }

        if (action === "RETAIN") {
          if (targetClass.id !== source.schoolClassId) {
            throw new AppError(400, "INVALID_CLASS_PROGRESSION", "Retention must keep the student in the same class");
          }
        } else {
          const sourceIndex = CLASS_PROGRESSION_CODES.indexOf(
            source.schoolClass.code as (typeof CLASS_PROGRESSION_CODES)[number]
          );
          const expectedCode = sourceIndex >= 0 ? CLASS_PROGRESSION_CODES[sourceIndex + 1] : undefined;
          if (source.schoolClass.code === "CLASS_10") {
            throw new AppError(400, "GRADUATION_REQUIRED", "Class 10 students must graduate instead of being promoted");
          }
          if (!expectedCode || targetClass.code !== expectedCode) {
            throw new AppError(400, "INVALID_CLASS_PROGRESSION", "Target class must be the next class in the school progression");
          }
        }
        targetClassId = targetClass.id;
      }

      const existingTargetEnrollment = await tx.enrollment.findUnique({
        where: {
          studentId_academicYearId: {
            studentId: source.studentId,
            academicYearId: targetYear.id,
          },
        },
        select: { id: true },
      });
      if (existingTargetEnrollment) {
        throw new AppError(409, "TARGET_ALREADY_ENROLLED", "Student already has an enrollment record in the target academic year");
      }

      const sourceStatus = action === "RETAIN" ? "RETAINED" : action === "GRADUATE" ? "GRADUATED" : "PROMOTED";
      const updateResult = await tx.enrollment.updateMany({
        where: { id: source.id, status: "ACTIVE" },
        data: { status: sourceStatus },
      });
      if (updateResult.count !== 1) {
        throw new AppError(409, "ENROLLMENT_ALREADY_PROCESSED", "This enrollment was processed by another request");
      }

      if (action === "GRADUATE") {
        return { graduated: true as const, enrollmentId: source.id, studentId: source.studentId };
      }

      return tx.enrollment.create({
        data: {
          studentId: source.studentId,
          schoolClassId: targetClassId!,
          academicYearId: targetYear.id,
          rollNumber: input.newRollNumber,
          status: "ACTIVE",
          promotedFromId: source.id,
        },
        include: {
          student: { select: { id: true, studentCode: true, fullName: true } },
          schoolClass: { select: { id: true, name: true, code: true } },
          academicYear: { select: { id: true, year: true, name: true } },
        },
      });
    });
  } catch (error) {
    throwEnrollmentUniqueConflict(error, "TARGET_ALREADY_ENROLLED");
  }
}
