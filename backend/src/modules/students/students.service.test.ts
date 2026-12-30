import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../lib/errors.js";
import { requireAdmin } from "../../middleware/authorize.js";
import type { CreateStudentInput, PromoteStudentInput } from "./students.schema.js";
import { createEnrollment, createStudent, getPromotionPreview, promoteStudent } from "./students.service.js";

const newStudentInput: CreateStudentInput = {
  studentCode: "S-2027-001",
  fullName: "Student Example",
  schoolClassId: "class-1",
  academicYearId: "year-2027",
  rollNumber: 1,
};

function promotionInput(overrides: Partial<PromoteStudentInput> = {}): PromoteStudentInput {
  return {
    fromEnrollmentId: "enrollment-2026",
    toSchoolClassId: "class-2",
    toAcademicYearId: "year-2027",
    action: "PROMOTE",
    ...overrides,
  };
}

function makePromotionPrisma(options: {
  sourceStatus?: string;
  sourceClassCode?: string;
  sourceClassId?: string;
  targetYear?: { id: string; year: number; name: string } | null;
  targetClassCode?: string;
  targetClassId?: string;
  targetExists?: boolean;
  failCreate?: boolean;
  failUnique?: boolean;
} = {}) {
  const source = {
    id: "enrollment-2026",
    studentId: "student-1",
    schoolClassId: options.sourceClassId ?? "class-1",
    academicYearId: "year-2026",
    status: options.sourceStatus ?? "ACTIVE",
    academicYear: { id: "year-2026", year: 2026, name: "2026" },
    schoolClass: { id: options.sourceClassId ?? "class-1", code: options.sourceClassCode ?? "CLASS_1" },
  };
  let sourceStatus = source.status;
  const writes: unknown[] = [];
  const created: unknown[] = [];
  const tx = {
    enrollment: {
      findUnique: async ({ where }: { where: Record<string, unknown> }) => {
        if (where.id === source.id) return { ...source, status: sourceStatus };
        return options.targetExists ? { id: "enrollment-existing-target" } : null;
      },
      updateMany: async ({ data }: { data: { status: string } }) => {
        writes.push({ table: "enrollment", op: "updateMany", status: data.status });
        if (sourceStatus !== "ACTIVE") return { count: 0 };
        sourceStatus = data.status;
        return { count: 1 };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        writes.push({ table: "enrollment", op: "create", data });
        if (options.failUnique) {
          throw { code: "P2002", meta: { target: ["studentId", "academicYearId"] } };
        }
        if (options.failCreate) throw new Error("simulated target enrollment failure");
        const row = { id: "enrollment-2027", ...data };
        created.push(row);
        return row;
      },
    },
    academicYear: {
      findUnique: async () => options.targetYear === undefined
        ? { id: "year-2027", year: 2027, name: "2027" }
        : options.targetYear,
    },
    schoolClass: {
      findUnique: async () => ({
        id: options.targetClassId ?? "class-2",
        code: options.targetClassCode ?? "CLASS_2",
        isActive: true,
      }),
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => {
      const priorStatus = sourceStatus;
      const priorCreatedCount = created.length;
      try {
        return await callback(tx);
      } catch (error) {
        sourceStatus = priorStatus;
        created.splice(priorCreatedCount);
        throw error;
      }
    },
  };
  return { prisma, writes, created, get sourceStatus() { return sourceStatus; } };
}

describe("student enrollment creation", () => {
  it("creates a new student and its selected-year enrollment in one transaction", async () => {
    const writes: string[] = [];
    const tx = {
      student: {
        create: async () => {
          writes.push("student.create");
          return { id: "student-new", studentCode: newStudentInput.studentCode };
        },
        findUniqueOrThrow: async () => ({
          id: "student-new",
          studentCode: newStudentInput.studentCode,
          enrollments: [{ academicYearId: "year-2027", schoolClassId: "class-1" }],
        }),
      },
      enrollment: {
        create: async () => {
          writes.push("enrollment.create");
          return { id: "enrollment-new" };
        },
      },
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
    };
    const prisma = {
      student: { findUnique: async () => null },
      schoolClass: { findUnique: async () => ({ id: "class-1", isActive: true }) },
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    };

    const result = await createStudent(newStudentInput, prisma as never);
    assert.equal(result.id, "student-new");
    assert.deepEqual(writes, ["student.create", "enrollment.create"]);
  });

  it("uses the backend current year even if the client sends an older year", async () => {
    const enrollmentWrites: Record<string, unknown>[] = [];
    const tx = {
      student: {
        create: async () => ({ id: "student-new", studentCode: newStudentInput.studentCode }),
        findUniqueOrThrow: async () => ({ id: "student-new", enrollments: [{ academicYearId: "year-2027" }] }),
      },
      enrollment: { create: async ({ data }: { data: Record<string, unknown> }) => { enrollmentWrites.push(data); return data; } },
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
    };
    const prisma = {
      student: { findUnique: async () => null },
      schoolClass: { findUnique: async () => ({ id: "class-1", isActive: true }) },
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    };
    await createStudent({ ...newStudentInput, academicYearId: "year-2026" }, prisma as never);
    assert.equal(enrollmentWrites[0]?.academicYearId, "year-2027");
  });

  it("enrolls into 2026 when 2026 is the active year", async () => {
    let enrolledYearId = "";
    const tx = {
      student: {
        create: async () => ({ id: "student-new", studentCode: newStudentInput.studentCode }),
        findUniqueOrThrow: async () => ({ id: "student-new", enrollments: [{ academicYearId: "year-2026" }] }),
      },
      enrollment: { create: async ({ data }: { data: Record<string, unknown> }) => { enrolledYearId = String(data.academicYearId); return data; } },
      academicYear: { findFirst: async () => ({ id: "year-2026", year: 2026, name: "2026" }) },
    };
    const prisma = {
      student: { findUnique: async () => null },
      schoolClass: { findUnique: async () => ({ id: "class-1", isActive: true }) },
      academicYear: { findFirst: async () => ({ id: "year-2026", year: 2026, name: "2026" }) },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    };
    await createStudent(newStudentInput, prisma as never);
    assert.equal(enrolledYearId, "year-2026");
  });

  it("rejects admission when no academic year is active", async () => {
    const tx = {
      student: { create: async () => assert.fail("student must not be created") },
      academicYear: { findFirst: async () => null },
    };
    const prisma = {
      student: { findUnique: async () => null },
      schoolClass: { findUnique: async () => ({ id: "class-1", isActive: true }) },
      academicYear: { findFirst: async () => null },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    };
    await assert.rejects(
      () => createStudent(newStudentInput, prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "NO_ACTIVE_ACADEMIC_YEAR"
    );
  });

  it("rejects a duplicate enrollment in the same academic year", async () => {
    const tx = {
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
      enrollment: {
        findUnique: async () => ({ id: "existing-enrollment" }),
        create: async () => assert.fail("duplicate enrollment must not be inserted"),
      },
    };
    const prisma = { ...tx, $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) };
    await assert.rejects(
      () => createEnrollment({ studentId: "student-1", schoolClassId: "class-1", academicYearId: "year-2027" }, prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "ALREADY_ENROLLED"
    );
  });

  it("uses the active year for a standalone enrollment even if the client submits an older year", async () => {
    let createdYearId = "";
    const tx = {
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
      enrollment: {
        findUnique: async () => null,
        create: async ({ data }: { data: { academicYearId: string } }) => {
          createdYearId = data.academicYearId;
          return data;
        },
      },
    };
    const prisma = { ...tx, $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) };
    await createEnrollment({ studentId: "student-1", schoolClassId: "class-1", academicYearId: "year-2026" }, prisma as never);
    assert.equal(createdYearId, "year-2027");
  });

  it("maps a concurrent unique-constraint conflict to a machine-readable duplicate error", async () => {
    const tx = {
      academicYear: { findFirst: async () => ({ id: "year-2027", year: 2027, name: "2027" }) },
      enrollment: {
        findUnique: async () => null,
        create: async () => {
          throw { code: "P2002", meta: { target: ["studentId", "academicYearId"] } };
        },
      },
    };
    const prisma = { ...tx, $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) };
    await assert.rejects(
      () => createEnrollment({ studentId: "student-1", schoolClassId: "class-1", academicYearId: "year-2027" }, prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "ALREADY_ENROLLED"
    );
  });
});

describe("academic year enrollment promotion", () => {
  it("previews next-class and graduation decisions without writing records", async () => {
    const activeEnrollments = [
      {
        id: "enrollment-class-9",
        studentId: "student-9",
        schoolClassId: "class-9",
        rollNumber: 4,
        student: { id: "student-9", studentCode: "S-9", fullName: "Class Nine" },
        schoolClass: { id: "class-9", name: "Class 9", code: "CLASS_9" },
      },
      {
        id: "enrollment-class-10",
        studentId: "student-10",
        schoolClassId: "class-10",
        rollNumber: 8,
        student: { id: "student-10", studentCode: "S-10", fullName: "Class Ten" },
        schoolClass: { id: "class-10", name: "Class 10", code: "CLASS_10" },
      },
    ];
    let enrollmentReads = 0;
    const prisma = {
      academicYear: { findMany: async () => [
        { id: "year-2026", year: 2026, name: "2026" },
        { id: "year-2027", year: 2027, name: "2027" },
      ] },
      enrollment: { findMany: async () => {
        enrollmentReads += 1;
        return enrollmentReads === 1 ? activeEnrollments : [];
      } },
      schoolClass: { findMany: async () => [
        { id: "class-10", name: "Class 10", code: "CLASS_10" },
      ] },
    };
    const preview = await getPromotionPreview("year-2026", "year-2027", prisma as never);
    assert.equal(preview.items[0]?.action, "PROMOTE");
    assert.equal(preview.items[0]?.targetClass?.code, "CLASS_10");
    assert.equal(preview.items[1]?.action, "GRADUATE");
    assert.equal(preview.items[1]?.targetClass, null);
    assert.equal(preview.items.every((item) => item.canProcess), true);
    assert.equal(enrollmentReads, 2);
  });

  it("promotes a student to the next canonical class in the following year", async () => {
    const mocked = makePromotionPrisma();
    const result = await promoteStudent(promotionInput(), mocked.prisma as never);
    assert.equal((result as { schoolClassId: string }).schoolClassId, "class-2");
    assert.equal(mocked.sourceStatus, "PROMOTED");
    assert.equal(mocked.created.length, 1);
  });

  it("retains a student in the same class in the following year", async () => {
    const mocked = makePromotionPrisma({ targetClassId: "class-1", targetClassCode: "CLASS_1" });
    await promoteStudent(
      promotionInput({ action: "RETAIN", toSchoolClassId: "class-1" }),
      mocked.prisma as never
    );
    assert.equal(mocked.sourceStatus, "RETAINED");
    assert.equal(mocked.created.length, 1);
  });

  it("graduates Class 10 without creating a target enrollment or changing the Student", async () => {
    const mocked = makePromotionPrisma({ sourceClassId: "class-10", sourceClassCode: "CLASS_10" });
    const result = await promoteStudent(
      promotionInput({ action: "GRADUATE", toSchoolClassId: undefined }),
      mocked.prisma as never
    );
    assert.equal((result as { graduated: boolean }).graduated, true);
    assert.equal(mocked.sourceStatus, "GRADUATED");
    assert.equal(mocked.created.length, 0);
    assert.deepEqual(mocked.writes, [{ table: "enrollment", op: "updateMany", status: "GRADUATED" }]);
  });

  it("rejects a target academic year that is not the following year", async () => {
    const mocked = makePromotionPrisma({ targetYear: { id: "year-2028", year: 2028, name: "2028" } });
    await assert.rejects(
      () => promoteStudent(promotionInput({ toAcademicYearId: "year-2028" }), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "INVALID_ACADEMIC_YEAR"
    );
    assert.equal(mocked.writes.length, 0);
  });

  it("rejects a target class that skips the canonical progression", async () => {
    const mocked = makePromotionPrisma({ targetClassId: "class-3", targetClassCode: "CLASS_3" });
    await assert.rejects(
      () => promoteStudent(promotionInput({ toSchoolClassId: "class-3" }), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "INVALID_CLASS_PROGRESSION"
    );
    assert.equal(mocked.writes.length, 0);
  });

  it("rejects a missing target academic year", async () => {
    const mocked = makePromotionPrisma({ targetYear: null });
    await assert.rejects(
      () => promoteStudent(promotionInput(), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "ACADEMIC_YEAR_NOT_FOUND"
    );
  });

  it("rejects an existing target-year enrollment", async () => {
    const mocked = makePromotionPrisma({ targetExists: true });
    await assert.rejects(
      () => promoteStudent(promotionInput(), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "TARGET_ALREADY_ENROLLED"
    );
    assert.equal(mocked.writes.length, 0);
  });

  it("maps a concurrent promotion duplicate to a machine-readable target enrollment error", async () => {
    const mocked = makePromotionPrisma({ failUnique: true });
    await assert.rejects(
      () => promoteStudent(promotionInput(), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "TARGET_ALREADY_ENROLLED"
    );
    assert.equal(mocked.sourceStatus, "ACTIVE");
  });

  it("rejects an already promoted or otherwise inactive source enrollment", async () => {
    const mocked = makePromotionPrisma({ sourceStatus: "PROMOTED" });
    await assert.rejects(
      () => promoteStudent(promotionInput(), mocked.prisma as never),
      (error: unknown) => error instanceof AppError && error.code === "ENROLLMENT_NOT_ACTIVE"
    );
    assert.equal(mocked.writes.length, 0);
  });

  it("rolls back the source status if target enrollment creation fails", async () => {
    const mocked = makePromotionPrisma({ failCreate: true });
    await assert.rejects(() => promoteStudent(promotionInput(), mocked.prisma as never));
    assert.equal(mocked.sourceStatus, "ACTIVE");
    assert.equal(mocked.created.length, 0);
  });

  it("preserves historical attendance, marks, and published results during promotion", async () => {
    const mocked = makePromotionPrisma();
    await promoteStudent(promotionInput(), mocked.prisma as never);
    assert.deepEqual(mocked.writes.map((write) => (write as { table: string }).table), ["enrollment", "enrollment"]);
    assert.equal(mocked.writes.some((write) => ["attendance", "mark", "publishedResult"].includes((write as { table: string }).table)), false);
  });

  it("blocks non-admin users at the Admin authorization guard", () => {
    const request = {
      auth: { userId: "teacher-user", email: "teacher@test.local", roles: ["TEACHER"], teacherId: "teacher-1" },
    } as Parameters<typeof requireAdmin>[0];
    let forwardedError: unknown;
    requireAdmin(request, {} as Parameters<typeof requireAdmin>[1], (error?: unknown) => {
      forwardedError = error;
    });
    assert.ok(forwardedError instanceof AppError);
    assert.equal(forwardedError.statusCode, 403);
  });
});
