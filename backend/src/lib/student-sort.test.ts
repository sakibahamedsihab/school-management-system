import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareStudentIds, sortAttendanceRoster, sortByStudentId, sortMarksRoster } from "./student-sort.js";

describe("student ID numeric sorting", () => {
  it("compares numeric suffixes of varying lengths", () => {
    const ids = ["nine-10", "nine-02", "nine-01", "nine-09"];
    assert.deepEqual(sortByStudentId(ids.map((studentCode) => ({ studentCode }))).map(x => x.studentCode),
      ["nine-01", "nine-02", "nine-09", "nine-10"]);
    assert.equal(compareStudentIds({ studentCode: "S-9" }, { studentCode: "S-10" }) < 0, true);
    assert.equal(compareStudentIds({ studentCode: "S-2027-001" }, { studentCode: "S-2027-010" }) < 0, true);
  });

  it("handles prefixes case-insensitively and uses normalized tie-breakers", () => {
    assert.equal(compareStudentIds({ studentCode: "ABC-2" }, { studentCode: "abc-10" }) < 0, true);
    assert.equal(compareStudentIds({ studentCode: "a-01", id: "z" }, { studentCode: "A-1", id: "a" }) < 0, true);
    assert.equal(compareStudentIds({ studentCode: "x", id: "b" }, { studentCode: "X", id: "a" }) > 0, true);
  });

  it("orders different prefixes, nonnumeric and mixed IDs deterministically", () => {
    const values = [null, "S-10", "alpha", "S-2", "beta-1"].map(studentCode => ({ studentCode }));
    assert.deepEqual(sortByStudentId(values).map(x => x.studentCode), ["alpha", "beta-1", "S-2", "S-10", null]);
    assert.doesNotThrow(() => compareStudentIds({ studentCode: null }, { studentCode: 42 }));
  });

  it("uses Student.id as final deterministic tie-breaker", () => {
    assert.equal(compareStudentIds({ studentCode: "S-01", id: "a" }, { studentCode: "S-1", id: "b" }) < 0, true);
  });

  it("orders attendance and marks roster records by their nested Student ID", () => {
    const roster = ["nine-10", "nine-02"].map((studentCode, i) => ({
      id: `enrollment-${i}`, student: { id: `student-${i}`, studentCode },
    }));
    assert.deepEqual(sortAttendanceRoster(roster).map(x => x.student.studentCode), ["nine-02", "nine-10"]);
    assert.deepEqual(sortMarksRoster(roster).map(x => x.student.studentCode), ["nine-02", "nine-10"]);
  });
});
