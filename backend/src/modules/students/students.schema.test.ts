import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createStudentSchema,
  deleteStudentSchema,
  updateStudentSchema,
} from "./students.schema.js";

describe("students.schema", () => {
  it("accepts a valid student payload with required class assignment", () => {
    const parsed = createStudentSchema.safeParse({
      studentCode: "  S-2027-001  ",
      fullName: "  Amina Rahman  ",
      schoolClassId: "class-1-id",
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.studentCode, "S-2027-001");
      assert.equal(parsed.data.fullName, "Amina Rahman");
      assert.equal(parsed.data.schoolClassId, "class-1-id");
    }
  });

  it("rejects missing or blank studentCode", () => {
    const missing = createStudentSchema.safeParse({
      fullName: "Amina Rahman",
      schoolClassId: "class-1-id",
    });
    assert.equal(missing.success, false);

    const blank = createStudentSchema.safeParse({
      studentCode: "   ",
      fullName: "Amina Rahman",
      schoolClassId: "class-1-id",
    });
    assert.equal(blank.success, false);
  });

  it("rejects missing or too-short fullName", () => {
    const parsed = createStudentSchema.safeParse({
      studentCode: "S-2027-002",
      fullName: "A",
      schoolClassId: "class-1-id",
    });
    assert.equal(parsed.success, false);
  });

  it("rejects missing or blank schoolClassId", () => {
    const missing = createStudentSchema.safeParse({
      studentCode: "S-2027-003",
      fullName: "Rafiq Islam",
    });
    assert.equal(missing.success, false);

    const blank = createStudentSchema.safeParse({
      studentCode: "S-2027-003",
      fullName: "Rafiq Islam",
      schoolClassId: "   ",
    });
    assert.equal(blank.success, false);
  });

  it("accepts a valid partial student update and trims text fields", () => {
    const parsed = updateStudentSchema.safeParse({
      studentCode: "  S-2027-010  ",
      fullName: "  Amina Rahman  ",
      dateOfBirth: "2015-05-10",
      gender: "Female",
      guardianName: "  Karim Rahman  ",
      guardianPhone: "01700000000",
      address: "Dhaka",
      admissionDate: "2021-01-05",
      isActive: false,
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.studentCode, "S-2027-010");
      assert.equal(parsed.data.fullName, "Amina Rahman");
      assert.equal(parsed.data.guardianName, "Karim Rahman");
      assert.equal(parsed.data.isActive, false);
    }
  });

  it("allows clearing nullable student profile fields", () => {
    const parsed = updateStudentSchema.safeParse({
      dateOfBirth: null,
      gender: null,
      guardianName: null,
      guardianPhone: null,
      address: null,
      admissionDate: null,
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.guardianName, null);
      assert.equal(parsed.data.dateOfBirth, null);
    }
  });

  it("rejects blank studentCode and too-short fullName on update", () => {
    assert.equal(updateStudentSchema.safeParse({ studentCode: "   " }).success, false);
    assert.equal(updateStudentSchema.safeParse({ fullName: "A" }).success, false);
  });

  it("rejects invalid dates and non-boolean isActive on update", () => {
    assert.equal(updateStudentSchema.safeParse({ dateOfBirth: "not-a-date" }).success, false);
    assert.equal(updateStudentSchema.safeParse({ admissionDate: "2021-13-40" }).success, false);
    assert.equal(updateStudentSchema.safeParse({ isActive: "yes" }).success, false);
  });

  it("requires adminPassword for student deletion", () => {
    assert.equal(deleteStudentSchema.safeParse({}).success, false);
    assert.equal(deleteStudentSchema.safeParse({ adminPassword: "" }).success, false);
    assert.equal(deleteStudentSchema.safeParse({ adminPassword: "secret" }).success, true);
  });
});
