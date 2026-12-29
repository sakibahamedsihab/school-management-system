import { AppError } from "../../lib/errors.js";
import { buildPaginatedResult, type PaginationParams } from "../../lib/pagination.js";
import { hashPassword } from "../../lib/password.js";
import { getPrisma } from "../../lib/prisma.js";
import type { CreateTeacherInput, UpdateTeacherInput } from "./teachers.schema.js";

export async function listTeachers(params: PaginationParams, search?: string, isActive?: boolean) {
  const prisma = getPrisma();

  const where = {
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" as const } },
            { employeeCode: { contains: search, mode: "insensitive" as const } },
            { user: { email: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.teacher.findMany({
      where,
      skip: params.skip,
      take: params.take,
      orderBy: { fullName: "asc" },
      include: {
        user: {
          select: { id: true, email: true, status: true, lastLoginAt: true },
        },
        classTeacherAssignments: {
          where: { isActive: true },
          include: {
            schoolClass: { select: { id: true, name: true } },
            academicYear: { select: { id: true, year: true, name: true } },
          },
        },
        subjectTeacherAssignments: {
          where: { isActive: true },
          include: {
            schoolClass: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true } },
            academicYear: { select: { id: true, year: true, name: true } },
          },
        },
      },
    }),
    prisma.teacher.count({ where }),
  ]);

  return buildPaginatedResult(items, total, params);
}

export async function createTeacher(input: CreateTeacherInput) {
  const prisma = getPrisma();

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new AppError(409, "EMAIL_EXISTS", "A user with this email already exists");
  }

  const teacherRole = await prisma.role.findUnique({
    where: { code: "TEACHER" },
    select: { id: true },
  });
  if (!teacherRole) {
    throw new AppError(500, "ROLE_MISSING", "TEACHER role is not seeded in database");
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        status: "ACTIVE",
        roles: {
          create: { roleId: teacherRole.id },
        },
      },
    });

    const teacher = await tx.teacher.create({
      data: {
        userId: user.id,
        fullName: input.fullName,
        employeeCode: input.employeeCode,
        phone: input.phone,
        designation: input.designation,
        joiningDate: input.joiningDate ? new Date(`${input.joiningDate}T00:00:00.000Z`) : undefined,
      },
    });

    if (input.classTeacherClassIds && input.classTeacherClassIds.length > 0) {
      let targetYearId = input.academicYearId;
      if (!targetYearId) {
        const activeYear = await tx.academicYear.findFirst({
          where: { isActive: true },
          select: { id: true },
        });
        targetYearId = activeYear?.id;
      }

      if (targetYearId) {
        const uniqueClassIds = Array.from(new Set(input.classTeacherClassIds));
        await tx.classTeacherAssignment.createMany({
          data: uniqueClassIds.map((schoolClassId) => ({
            teacherId: teacher.id,
            schoolClassId,
            academicYearId: targetYearId,
            isActive: true,
          })),
          skipDuplicates: true,
        });
      }
    }

    return tx.teacher.findUniqueOrThrow({
      where: { id: teacher.id },
      include: {
        user: {
          select: { id: true, email: true, status: true },
        },
        classTeacherAssignments: {
          where: { isActive: true },
          include: {
            schoolClass: { select: { id: true, name: true } },
            academicYear: { select: { id: true, year: true, name: true } },
          },
        },
      },
    });
  });
}

export async function updateTeacher(id: string, input: UpdateTeacherInput) {
  const prisma = getPrisma();
  const existing = await prisma.teacher.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Teacher not found");
  }

  return prisma.teacher.update({
    where: { id },
    data: {
      ...input,
      joiningDate:
        input.joiningDate === undefined
          ? undefined
          : input.joiningDate === null
            ? null
            : new Date(`${input.joiningDate}T00:00:00.000Z`),
    },
    include: {
      user: {
        select: { id: true, email: true, status: true },
      },
    },
  });
}
