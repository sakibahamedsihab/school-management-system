import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assignMeritPositions,
  calculateStudentResult,
  type GradingPolicyInput,
  type SubjectAssessmentInput,
} from "./results.calculator.js";

function makeFullSubject(
  subjectId: string,
  subjectName: string,
  marks: [number | null, number | null, number | null, number | null, number | null, number | null]
): SubjectAssessmentInput {
  return {
    subjectId,
    subjectName,
    subjectCode: null,
    assessments: [
      { examType: "TUTORIAL_1", maxMarks: 25, obtainedMarks: marks[0] },
      { examType: "TUTORIAL_2", maxMarks: 25, obtainedMarks: marks[1] },
      { examType: "HALF_YEARLY", maxMarks: 100, obtainedMarks: marks[2] },
      { examType: "TUTORIAL_3", maxMarks: 25, obtainedMarks: marks[3] },
      { examType: "TUTORIAL_4", maxMarks: 25, obtainedMarks: marks[4] },
      { examType: "YEARLY", maxMarks: 100, obtainedMarks: marks[5] },
    ],
  };
}

const sampleConfirmedPolicy: GradingPolicyInput = {
  id: "policy-1",
  name: "Test Confirmed Policy",
  isConfirmed: true,
  bands: [
    { letterGrade: "A+", gradePoint: 5, minPercentage: 80, maxPercentage: 100, isPassing: true },
    { letterGrade: "A", gradePoint: 4, minPercentage: 70, maxPercentage: 79.99, isPassing: true },
    { letterGrade: "B", gradePoint: 3, minPercentage: 50, maxPercentage: 69.99, isPassing: true },
    { letterGrade: "F", gradePoint: 0, minPercentage: 0, maxPercentage: 49.99, isPassing: false },
  ],
};

describe("results.calculator", () => {
  it("adds all six assessments without weighting and computes dynamic max totals", () => {
    const subjects = [
      makeFullSubject("s1", "Bangla", [20, 22, 80, 21, 23, 84]), // 250 / 300
      makeFullSubject("s2", "English", [18, 19, 75, 20, 18, 80]), // 230 / 300
    ];

    const result = calculateStudentResult(subjects, null);
    assert.equal(result.subjectCount, 2);
    assert.equal(result.totalObtainedMarks, 480);
    assert.equal(result.totalMaxMarks, 600); // dynamic: 2 × 300
    assert.equal(result.percentage, 80);
    assert.equal(result.isIncomplete, false);
    assert.equal(result.overallLetterGrade, null); // no policy applied
    assert.equal(result.meritPosition, null); // merit policy not yet approved
  });

  it("keeps missing marks (null) distinct from genuine zero (0)", () => {
    const zeroSubject = makeFullSubject("s1", "Math", [0, 0, 0, 0, 0, 0]);
    const zeroResult = calculateStudentResult([zeroSubject], sampleConfirmedPolicy);
    assert.equal(zeroResult.isIncomplete, false);
    assert.equal(zeroResult.totalObtainedMarks, 0);
    assert.equal(zeroResult.missingEntriesCount, 0);

    const missingSubject = makeFullSubject("s2", "Science", [20, null, 80, 20, 20, 80]);
    const missingResult = calculateStudentResult([missingSubject], sampleConfirmedPolicy);
    assert.equal(missingResult.isIncomplete, true);
    assert.equal(missingResult.missingEntriesCount, 1);
    assert.equal(missingResult.totalObtainedMarks, 220);
    assert.equal(missingResult.percentage, null);
  });

  it("never suppresses a result when a student fails a subject", () => {
    const subjects = [
      makeFullSubject("s1", "Bangla", [22, 23, 85, 24, 24, 90]), // 268/300 -> 89.33% (A+)
      makeFullSubject("s2", "Math", [5, 5, 20, 5, 5, 20]), // 60/300 -> 20% (F)
    ];

    const result = calculateStudentResult(subjects, sampleConfirmedPolicy);
    assert.equal(result.hasFailedSubject, true);
    assert.equal(result.subjects.length, 2);
    assert.equal(result.subjects[0].letterGrade, "A+");
    assert.equal(result.subjects[1].letterGrade, "F");
    assert.equal(result.subjects[1].isPassing, false);
    assert.equal(result.totalObtainedMarks, 328);
    assert.equal(result.totalMaxMarks, 600);
  });

  it("ignores unconfirmed grading policies", () => {
    const unconfirmed: GradingPolicyInput = {
      ...sampleConfirmedPolicy,
      isConfirmed: false,
    };
    const result = calculateStudentResult(
      [makeFullSubject("s1", "Bangla", [20, 20, 80, 20, 20, 80])],
      unconfirmed
    );
    assert.equal(result.gradingPolicyApplied, null);
    assert.equal(result.subjects[0].letterGrade, null);
    assert.equal(result.overallGpa, null);
  });

  it("assigns merit positions using standard competition ranking (1, 2, 2, 4)", () => {
    const ranks = assignMeritPositions([
      { id: "r1", totalObtainedMarks: 450 },
      { id: "r2", totalObtainedMarks: 520 },
      { id: "r3", totalObtainedMarks: 450 },
      { id: "r4", totalObtainedMarks: 400 },
    ]);

    assert.equal(ranks.get("r2"), 1);
    assert.equal(ranks.get("r1"), 2);
    assert.equal(ranks.get("r3"), 2);
    assert.equal(ranks.get("r4"), 4);
  });
});
