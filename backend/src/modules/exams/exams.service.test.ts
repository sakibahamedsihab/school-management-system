import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../lib/errors.js";
import type { AuthContext } from "../../middleware/auth.js";
import { requireAdmin } from "../../middleware/authorize.js";
import { initializeAnnualExams, listAssessmentsForUser } from "./exams.service.js";

type AssessmentListPrisma = NonNullable<Parameters<typeof listAssessmentsForUser>[2]>;

function makePrisma(assignments: { subjectId: string; academicYearId: string }[] = []) {
  let assignmentQuery: unknown;
  let assessmentQuery: unknown;
  const prisma = {
    subjectTeacherAssignment: {
      findMany: async (args: unknown) => {
        assignmentQuery = args;
        return assignments;
      },
    },
    assessment: {
      findMany: async (args: unknown) => {
        assessmentQuery = args;
        return [];
      },
    },
  } as unknown as AssessmentListPrisma;
  return { prisma, get assignmentQuery() { return assignmentQuery; }, get assessmentQuery() { return assessmentQuery; } };
}

function teacherAuth(teacherId: string): AuthContext {
  return {
    userId: `user-${teacherId}`,
    email: `${teacherId}@school.test`,
    roles: ["TEACHER"],
    teacherId,
  };
}

describe("assessment assignment scope", () => {
  it("includes every active class/subject assignment for one teacher", async () => {
    const mocked = makePrisma([
      { subjectId: "bengali", academicYearId: "year-1" },
      { subjectId: "agriculture", academicYearId: "year-1" },
    ]);
    await listAssessmentsForUser(teacherAuth("teacher-a"), {}, mocked.prisma);
    assert.deepEqual(mocked.assignmentQuery, {
      where: { teacherId: "teacher-a", isActive: true },
      select: { subjectId: true, academicYearId: true },
    });
    assert.deepEqual(
      (mocked.assessmentQuery as { where: { OR: unknown[] } }).where.OR,
      [
        { subjectId: "bengali", exam: { academicYearId: "year-1" } },
        { subjectId: "agriculture", exam: { academicYearId: "year-1" } },
      ]
    );
  });

  it("scopes the assignment lookup to the authenticated teacher and excludes inactive rows", async () => {
    const mocked = makePrisma();
    await listAssessmentsForUser(teacherAuth("teacher-b"), {}, mocked.prisma);
    assert.deepEqual(mocked.assignmentQuery, {
      where: { teacherId: "teacher-b", isActive: true },
      select: { subjectId: true, academicYearId: true },
    });
  });
});

describe("annual exam setup", () => {
  it("blocks a non-admin from the initialization authorization guard", () => {
    const request = { auth: teacherAuth("teacher-a") } as Parameters<typeof requireAdmin>[0];
    let forwardedError: unknown;
    requireAdmin(request, {} as Parameters<typeof requireAdmin>[1], (error?: unknown) => {
      forwardedError = error;
    });
    assert.ok(forwardedError instanceof AppError);
    assert.equal(forwardedError.statusCode, 403);
  });

  it("creates the six exams and missing active-subject assessments once, preserving existing data", async () => {
    const exams = new Map<string, Record<string, unknown>>();
    const assessments = new Map<string, Record<string, unknown>>();
    const existingExam = {
      id: "existing-tutorial-1",
      academicYearId: "year-1",
      type: "TUTORIAL_1",
      name: "Existing exam name",
      displayOrder: 9,
      maxMarksPerSubject: 30,
    };
    exams.set("TUTORIAL_1", existingExam);
    assessments.set("existing-tutorial-1:subject-1", {
      id: "assessment-existing",
      examId: "existing-tutorial-1",
      subjectId: "subject-1",
      maxMarks: 30,
      status: "LOCKED",
      marks: [{ id: "mark-1", marksObtained: 28 }],
    });
    const tx = {
      academicYear: { findUnique: async () => ({ id: "year-1", year: 2027 }) },
      subject: { findMany: async () => [{ id: "subject-1", schoolClassId: "class-1" }, { id: "subject-2", schoolClassId: "class-1" }] },
      exam: { upsert: async (args: { where: { academicYearId_type: { type: string } }; create: Record<string, unknown> }) => {
        const type = args.where.academicYearId_type.type;
        let row = exams.get(type);
        if (!row) {
          row = { id: `exam-${type}`, ...args.create };
          exams.set(type, row);
        }
        return row;
      } },
      assessment: { createMany: async (args: { data: Record<string, unknown>[]; skipDuplicates: boolean }) => {
        assert.equal(args.skipDuplicates, true);
        let count = 0;
        for (const row of args.data) {
          const key = `${row.examId}:${row.subjectId}`;
          if (!assessments.has(key)) {
            assessments.set(key, { id: `assessment-${key}`, ...row, status: "DRAFT", marks: [] });
            count += 1;
          }
        }
        return { count };
      } },
    };
    const prisma = { ...tx, $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback(tx) };

    const result = await initializeAnnualExams({ academicYearId: "year-1" }, prisma as never);
    assert.equal(result.examCount, 6);
    assert.equal(result.assessmentsCreated, 11);
    assert.deepEqual(exams.get("TUTORIAL_1"), existingExam);
    assert.deepEqual(assessments.get("existing-tutorial-1:subject-1"), {
      id: "assessment-existing",
      examId: "existing-tutorial-1",
      subjectId: "subject-1",
      maxMarks: 30,
      status: "LOCKED",
      marks: [{ id: "mark-1", marksObtained: 28 }],
    });

    const repeat = await initializeAnnualExams({ academicYearId: "year-1" }, prisma as never);
    assert.equal(repeat.examCount, 6);
    assert.equal(repeat.assessmentsCreated, 0);
    assert.equal(assessments.size, 12);
  });
});
