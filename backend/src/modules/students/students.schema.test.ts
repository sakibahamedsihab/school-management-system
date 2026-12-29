import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createStudentSchema, deleteStudentSchema } from "./students.schema.js";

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

  it("requires adminPassword for student deletion", () => {
    assert.equal(deleteStudentSchema.safeParse({}).success, false);
    assert.equal(deleteStudentSchema.safeParse({ adminPassword: "" }).success, false);
    assert.equal(deleteStudentSchema.safeParse({ adminPassword: "secret" }).success, true);
  });
});
