import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AuthContext } from "../../middleware/auth.js";
import { listAssessmentsForUser } from "./exams.service.js";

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
