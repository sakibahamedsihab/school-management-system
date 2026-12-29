import { AppError } from "../../lib/errors.js";
import { buildPaginatedResult, type PaginationParams } from "../../lib/pagination.js";
import { verifyPassword } from "../../lib/password.js";
import { getPrisma } from "../../lib/prisma.js";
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

export async function listStudents(
  params: PaginationParams,
  filters: {
    search?: string;
    schoolClassId?: string;
    academicYearId?: string;
    isActive?: boolean;
  }
) {
  const prisma = getPrisma();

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
      skip: params.skip,
      take: params.take,
      orderBy: { fullName: "asc" },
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

  return buildPaginatedResult(items, total, params);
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

export async function createStudent(input: CreateStudentInput) {
  const prisma = getPrisma();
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

  const academicYear = input.academicYearId
    ? await prisma.academicYear.findUnique({
        where: { id: input.academicYearId },
        select: { id: true, name: true, year: true },
      })
    : await prisma.academicYear.findFirst({
        where: { isActive: true },
        orderBy: { year: "desc" },
        select: { id: true, name: true, year: true },
      });

  if (!academicYear) {
    throw new AppError(
      400,
      "NO_ACTIVE_ACADEMIC_YEAR",
      "No active academic year found. Please select or activate an academic year."
    );
  }

  return prisma.$transaction(async (tx) => {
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
}) {
  const prisma = getPrisma();
  return prisma.enrollment.findMany({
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
    orderBy: [{ rollNumber: "asc" }, { student: { fullName: "asc" } }],
  });
}

export async function createEnrollment(input: CreateEnrollmentInput) {
  const prisma = getPrisma();
  const existing = await prisma.enrollment.findUnique({
    where: {
      studentId_academicYearId: {
        studentId: input.studentId,
        academicYearId: input.academicYearId,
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

  return prisma.enrollment.create({
    data: input,
    include: {
      student: { select: { id: true, studentCode: true, fullName: true } },
      schoolClass: { select: { id: true, name: true } },
      academicYear: { select: { id: true, year: true, name: true } },
    },
  });
}

export async function promoteStudent(input: PromoteStudentInput) {
  const prisma = getPrisma();

  const source = await prisma.enrollment.findUnique({
    where: { id: input.fromEnrollmentId },
    include: {
      academicYear: true,
    },
  });

  if (!source) {
    throw new AppError(404, "ENROLLMENT_NOT_FOUND", "Source enrollment not found");
  }
  if (source.status !== "ACTIVE") {
    throw new AppError(
      400,
      "ENROLLMENT_NOT_ACTIVE",
      "Only an active enrollment can be promoted"
    );
  }
  if (source.academicYearId === input.toAcademicYearId) {
    throw new AppError(
      400,
      "SAME_ACADEMIC_YEAR",
      "Target academic year must be different from the source academic year"
    );
  }

  const alreadyEnrolled = await prisma.enrollment.findUnique({
    where: {
      studentId_academicYearId: {
        studentId: source.studentId,
        academicYearId: input.toAcademicYearId,
      },
    },
    select: { id: true },
  });
  if (alreadyEnrolled) {
    throw new AppError(
      409,
      "TARGET_ALREADY_ENROLLED",
      "Student already has an enrollment record in the target academic year"
    );
  }

  // Transactionally preserve history: mark previous enrollment PROMOTED and create linked new enrollment
  return prisma.$transaction(async (tx) => {
    await tx.enrollment.update({
      where: { id: source.id },
      data: { status: "PROMOTED" },
    });

    return tx.enrollment.create({
      data: {
        studentId: source.studentId,
        schoolClassId: input.toSchoolClassId,
        academicYearId: input.toAcademicYearId,
        rollNumber: input.newRollNumber,
        status: "ACTIVE",
        promotedFromId: source.id,
      },
      include: {
        student: { select: { id: true, studentCode: true, fullName: true } },
        schoolClass: { select: { id: true, name: true } },
        academicYear: { select: { id: true, year: true, name: true } },
      },
    });
  });
}
