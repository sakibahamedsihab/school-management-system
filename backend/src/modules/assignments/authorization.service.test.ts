import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../lib/errors.js";
import type { AuthContext } from "../../middleware/auth.js";
import {
  assertCanAccessClassAttendance,
  assertCanAccessSubjectMarks,
  assertCanEditAttendanceWithinWindow,
  assertCanOverrideSubmittedMarks,
  assertRoles,
  type AssignmentCheckerDeps,
} from "./authorization.service.js";

const adminAuth: AuthContext = {
  userId: "user-admin",
  email: "admin@school.edu",
  roles: ["ADMIN"],
  teacherId: null,
};

const teacherAuth: AuthContext = {
  userId: "user-t1",
  email: "teacher1@school.edu",
  roles: ["TEACHER"],
  teacherId: "teacher-1",
};

const mockDeps: AssignmentCheckerDeps = {
  // Teacher 1 is class teacher ONLY for class-1 in year-2026
  async hasClassTeacher(teacherId, schoolClassId, academicYearId) {
    return (
      teacherId === "teacher-1" &&
      schoolClassId === "class-1" &&
      academicYearId === "year-2026"
    );
  },
  // Teacher 1 is subject teacher ONLY for math in class-2 in year-2026
  async hasSubjectTeacher(teacherId, schoolClassId, subjectId, academicYearId) {
    return (
      teacherId === "teacher-1" &&
      schoolClassId === "class-2" &&
      subjectId === "subj-math" &&
      academicYearId === "year-2026"
    );
  },
};

describe("authorization.service", () => {
  it("allows matching role and rejects unauthenticated or wrong role", () => {
    assert.doesNotThrow(() => assertRoles(adminAuth, ["ADMIN"]));
    assert.doesNotThrow(() => assertRoles(teacherAuth, ["TEACHER", "ADMIN"]));

    assert.throws(
      () => assertRoles(undefined, ["ADMIN"]),
      (err: unknown) => err instanceof AppError && err.statusCode === 401
    );
    assert.throws(
      () => assertRoles(teacherAuth, ["ADMIN"]),
      (err: unknown) => err instanceof AppError && err.statusCode === 403
    );
  });

  it("permits assigned class teacher attendance and blocks unauthorized class IDs", async () => {
    const allowed = await assertCanAccessClassAttendance(
      teacherAuth,
      "class-1",
      "year-2026",
      mockDeps
    );
    assert.equal(allowed.via, "CLASS_TEACHER");

    const adminAllowed = await assertCanAccessClassAttendance(
      adminAuth,
      "class-99",
      "year-2026",
      mockDeps
    );
    assert.equal(adminAllowed.via, "ADMIN");

    await assert.rejects(
      () => assertCanAccessClassAttendance(teacherAuth, "class-2", "year-2026", mockDeps),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 403 &&
        err.code === "CLASS_TEACHER_REQUIRED"
    );
  });

  it("permits assigned subject teacher marks and blocks unauthorized subject/class IDs", async () => {
    const allowed = await assertCanAccessSubjectMarks(
      teacherAuth,
      "class-2",
      "subj-math",
      "year-2026",
      mockDeps
    );
    assert.equal(allowed.via, "SUBJECT_TEACHER");

    // Being class teacher of class-1 does NOT grant marks access to class-1 subjects
    await assert.rejects(
      () =>
        assertCanAccessSubjectMarks(
          teacherAuth,
          "class-1",
          "subj-english",
          "year-2026",
          mockDeps
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 403 &&
        err.code === "SUBJECT_TEACHER_REQUIRED"
    );
  });

  it("allows submitted mark override only for Admin with a clear reason", () => {
    assert.doesNotThrow(() =>
      assertCanOverrideSubmittedMarks(adminAuth, "Rechecked exam script #104")
    );

    assert.throws(
      () => assertCanOverrideSubmittedMarks(teacherAuth, "Typo fix"),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 403 &&
        err.code === "ADMIN_OVERRIDE_REQUIRED"
    );

    assert.throws(
      () => assertCanOverrideSubmittedMarks(adminAuth, "ok"),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 400 &&
        err.code === "OVERRIDE_REASON_REQUIRED"
    );
  });

  it("enforces the 30-minute attendance edit window", () => {
    const submittedAt = new Date("2026-01-10T09:00:00Z");
    const deadline = new Date(submittedAt.getTime() + 30 * 60 * 1000);

    const within = assertCanEditAttendanceWithinWindow(
      teacherAuth,
      deadline,
      new Date("2026-01-10T09:29:00Z")
    );
    assert.equal(within.isAdminOverride, false);

    assert.throws(
      () =>
        assertCanEditAttendanceWithinWindow(
          teacherAuth,
          deadline,
          new Date("2026-01-10T09:31:00Z")
        ),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 403 &&
        err.code === "ATTENDANCE_EDIT_WINDOW_EXPIRED"
    );

    const adminOverride = assertCanEditAttendanceWithinWindow(
      adminAuth,
      deadline,
      new Date("2026-01-10T10:00:00Z"),
      "Approved medical leave correction"
    );
    assert.equal(adminOverride.isAdminOverride, true);
  });
});
