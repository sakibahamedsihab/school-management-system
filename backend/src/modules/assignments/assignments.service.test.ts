import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../lib/errors.js";
import type { AuthContext } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import type { AssignSubjectTeacherInput } from "./assignments.schema.js";
import {
  updateSubjectTeacherAssignmentStatus,
  upsertSubjectTeacherAssignment,
} from "./assignments.service.js";

type ServicePrisma = NonNullable<Parameters<typeof upsertSubjectTeacherAssignment>[1]>;

const input: AssignSubjectTeacherInput = {
  teacherId: "teacher-1",
  schoolClassId: "class-1",
  subjectId: "subject-1",
  academicYearId: "year-1",
  isActive: true,
};

function makePrisma(options: {
  teacher?: { isActive: boolean; user: { status: "ACTIVE" | "INACTIVE" | "SUSPENDED" } } | null;
  subjectClassId?: string;
  exams?: { id: string; maxMarksPerSubject: number }[];
  assessmentExamIds?: string[];
  existingAssignmentActive?: boolean;
} = {}) {
  const calls: { upsert?: unknown; update?: unknown; assessments?: unknown; deleteCalled: boolean } = {
    deleteCalled: false,
  };
  let assignmentActive = options.existingAssignmentActive ?? false;
  const prisma = {
    teacher: {
      findUnique: async () => options.teacher === undefined
        ? { id: "teacher-1", isActive: true, user: { status: "ACTIVE" as const } }
        : options.teacher,
    },
    subject: {
      findUnique: async (args: unknown) => {
        const subjectId = (args as { where: { id: string } }).where.id;
        return {
          schoolClassId: options.subjectClassId ?? (subjectId === "subject-agriculture" ? "class-8" : "class-1"),
        };
      },
    },
    subjectTeacherAssignment: {
      findUnique: async (args: unknown) => {
        const where = (args as { where: Record<string, unknown> }).where;
        if (!('id' in where)) {
          return options.existingAssignmentActive === undefined ? null : { isActive: options.existingAssignmentActive };
        }
        const teacher = options.teacher === undefined
          ? { isActive: true, user: { status: "ACTIVE" as const } }
          : options.teacher;
        return teacher ? { subjectId: input.subjectId, academicYearId: input.academicYearId, teacher } : null;
      },
      upsert: async (args: unknown) => {
        calls.upsert = args;
        assignmentActive = true;
        return { id: "assignment-1", isActive: true };
      },
      update: async (args: unknown) => {
        calls.update = args;
        assignmentActive = (args as { data: { isActive: boolean } }).data.isActive;
        return {
          id: "assignment-1",
          isActive: assignmentActive,
          subjectId: input.subjectId,
          academicYearId: input.academicYearId,
        };
      },
      delete: async () => {
        calls.deleteCalled = true;
      },
    },
    exam: {
      findMany: async () => options.exams ?? defaultExams,
    },
    assessment: {
      findMany: async () => (options.assessmentExamIds ?? (options.exams ?? defaultExams).map((exam) => exam.id))
        .map((examId) => ({ examId })),
    },
    $transaction: async (callback: (tx: ServicePrisma) => Promise<unknown>) => {
      const wasActive = assignmentActive;
      try {
        return await callback(prisma as unknown as ServicePrisma);
      } catch (error) {
        assignmentActive = wasActive;
        throw error;
      }
    },
  } as unknown as ServicePrisma;
  return { prisma, calls, isAssignmentActive: () => assignmentActive };
}

const defaultExams = Array.from({ length: 6 }, (_, index) => ({ id: `exam-${index + 1}`, maxMarksPerSubject: 25 }));

describe("subject teacher assignment service", () => {
  it("allows an active teacher with an active user", async () => {
    const { prisma } = makePrisma();
    await assert.doesNotReject(() => upsertSubjectTeacherAssignment(input, prisma));
  });

  it("rejects an inactive teacher", async () => {
    const { prisma } = makePrisma({
      teacher: { isActive: false, user: { status: "ACTIVE" } },
    });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "TEACHER_NOT_FOUND"
    );
  });

  it("rejects an active teacher with an inactive user", async () => {
    const { prisma } = makePrisma({
      teacher: { isActive: true, user: { status: "INACTIVE" } },
    });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "TEACHER_NOT_FOUND"
    );
  });

  it("rejects an active teacher with a suspended user", async () => {
    const { prisma } = makePrisma({
      teacher: { isActive: true, user: { status: "SUSPENDED" } },
    });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "TEACHER_NOT_FOUND"
    );
  });

  it("rejects an unknown teacher", async () => {
    const { prisma } = makePrisma({ teacher: null });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "TEACHER_NOT_FOUND"
    );
  });

  it("rejects a subject that belongs to another class", async () => {
    const { prisma, calls } = makePrisma({ subjectClassId: "class-2" });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "SUBJECT_CLASS_MISMATCH"
    );
    assert.equal(calls.upsert, undefined);
  });

  it("upserts on the teacher, subject and year unique key to reuse/reactivate assignments", async () => {
    const { prisma, calls } = makePrisma();
    await upsertSubjectTeacherAssignment(input, prisma);
    assert.deepEqual(calls.upsert, {
      where: {
        teacherId_subjectId_academicYearId: {
          teacherId: input.teacherId,
          subjectId: input.subjectId,
          academicYearId: input.academicYearId,
        },
      },
      update: { isActive: true, schoolClassId: input.schoolClassId },
      create: input,
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true } },
        schoolClass: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        academicYear: { select: { id: true, year: true, name: true } },
      },
    });
  });

  it("supports multiple classes and subjects for the same teacher", async () => {
    const { prisma, calls } = makePrisma();
    const first = { ...input };
    const second = {
      ...input,
      schoolClassId: "class-8",
      subjectId: "subject-agriculture",
    };
    await upsertSubjectTeacherAssignment(first, prisma);
    await upsertSubjectTeacherAssignment(second, prisma);
    assert.deepEqual(calls.upsert, {
      where: {
        teacherId_subjectId_academicYearId: {
          teacherId: "teacher-1",
          subjectId: "subject-agriculture",
          academicYearId: "year-1",
        },
      },
      update: { isActive: true, schoolClassId: "class-8" },
      create: second,
      include: {
        teacher: { select: { id: true, fullName: true, employeeCode: true } },
        schoolClass: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        academicYear: { select: { id: true, year: true, name: true } },
      },
    });
  });

  it("rejects assignment when exam setup or subject assessments are missing", async () => {
    const { prisma, calls } = makePrisma({ exams: defaultExams, assessmentExamIds: ["exam-1"] });
    await assert.rejects(
      () => upsertSubjectTeacherAssignment(input, prisma),
      (error: unknown) => error instanceof AppError && error.code === "EXAM_SETUP_REQUIRED"
    );
    assert.equal(calls.upsert, undefined);
  });

  it("allows assignment when the complete exam setup exists", async () => {
    const { prisma, calls } = makePrisma({ exams: defaultExams });
    await upsertSubjectTeacherAssignment(input, prisma);
    assert.ok(calls.upsert);
  });

  it("deactivates an assignment by updating it without deleting the record", async () => {
    const { prisma, calls } = makePrisma();
    await updateSubjectTeacherAssignmentStatus("assignment-1", false, prisma);
    assert.deepEqual(calls.update, {
      where: { id: "assignment-1" },
      data: { isActive: false },
    });
    assert.equal(calls.deleteCalled, false);
  });

  it("rejects reactivation while exam setup is incomplete and leaves it inactive", async () => {
    const { prisma, calls, isAssignmentActive } = makePrisma({ exams: [], existingAssignmentActive: false });
    await assert.rejects(
      () => updateSubjectTeacherAssignmentStatus("assignment-1", true, prisma),
      (error: unknown) => error instanceof AppError && error.code === "EXAM_SETUP_REQUIRED"
    );
    assert.equal(calls.update, undefined);
    assert.equal(isAssignmentActive(), false);
  });

  it("reactivates when all required assessments exist", async () => {
    const { prisma, calls } = makePrisma({ exams: defaultExams });
    await updateSubjectTeacherAssignmentStatus("assignment-1", true, prisma);
    assert.equal((calls.update as { data: { isActive: boolean } }).data.isActive, true);
  });

  for (const teacher of [
    { isActive: false, user: { status: "ACTIVE" as const } },
    { isActive: true, user: { status: "INACTIVE" as const } },
    { isActive: true, user: { status: "SUSPENDED" as const } },
  ]) {
    it(`rejects reactivation for teacher active=${teacher.isActive}, user=${teacher.user.status}`, async () => {
      const { prisma, calls, isAssignmentActive } = makePrisma({ teacher });
      await assert.rejects(
        () => updateSubjectTeacherAssignmentStatus("assignment-1", true, prisma),
        (error: unknown) => error instanceof AppError && error.code === "TEACHER_NOT_FOUND"
      );
      assert.equal(calls.update, undefined);
      assert.equal(isAssignmentActive(), false);
    });
  }

  it("reactivates an active teacher's assignment without creating a duplicate", async () => {
    const { prisma, calls } = makePrisma({ exams: defaultExams });
    await updateSubjectTeacherAssignmentStatus("assignment-1", true, prisma);
    assert.equal(calls.upsert, undefined);
    assert.deepEqual(calls.update, {
      where: { id: "assignment-1" },
      data: { isActive: true },
    });
  });

});

describe("subject assignment mutation authorization", () => {
  const teacherAuth: AuthContext = {
    userId: "user-teacher",
    email: "teacher@school.test",
    roles: ["TEACHER"],
    teacherId: "teacher-1",
  };

  for (const method of ["POST", "PATCH"] as const) {
    it(`rejects a teacher token on the assignment ${method} route guard`, () => {
      let forwardedError: unknown;
      const request = { auth: teacherAuth } as Parameters<typeof requireAdmin>[0];
      requireAdmin(request, {} as Parameters<typeof requireAdmin>[1], (error?: unknown) => {
        forwardedError = error;
      });
      assert.ok(forwardedError instanceof AppError);
      assert.equal(forwardedError.statusCode, 403);
    });
  }
});
