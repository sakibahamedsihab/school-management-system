import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderReportCardHtml, type ReportCardSnapshot } from "./report-card.template.js";

describe("report-card.template", () => {
  it("renders all six assessments, escapes HTML, and distinguishes missing vs zero", () => {
    const snapshot: ReportCardSnapshot = {
      enrollment: {
        id: "enr-1",
        rollNumber: 12,
        student: {
          id: "stu-1",
          studentCode: "S-1001",
          fullName: "Amina <Test> O'Connor",
        },
        schoolClass: { id: "cls-1", name: "Class 5" },
        academicYear: { id: "yr-2026", year: 2026, name: "2026" },
      },
      result: {
        subjectCount: 1,
        totalObtainedMarks: 120,
        totalMaxMarks: 300,
        percentage: null,
        isIncomplete: true,
        missingEntriesCount: 1,
        hasFailedSubject: true,
        overallLetterGrade: null,
        overallGpa: null,
        gradingPolicyApplied: null,
        meritPosition: null,
        subjects: [
          {
            subjectId: "sub-1",
            subjectName: "Mathematics",
            subjectCode: "MATH",
            assessments: [
              { examType: "TUTORIAL_1", maxMarks: 25, obtainedMarks: 0 },
              { examType: "TUTORIAL_2", maxMarks: 25, obtainedMarks: null },
              { examType: "HALF_YEARLY", maxMarks: 100, obtainedMarks: 50 },
              { examType: "TUTORIAL_3", maxMarks: 25, obtainedMarks: 10 },
              { examType: "TUTORIAL_4", maxMarks: 25, obtainedMarks: 10 },
              { examType: "YEARLY", maxMarks: 100, obtainedMarks: 50 },
            ],
            obtainedTotal: 120,
            maxTotal: 300,
            percentage: null,
            isIncomplete: true,
            letterGrade: "F",
            gradePoint: 0,
            isPassing: false,
          },
        ],
      },
    };

    const html = renderReportCardHtml(snapshot, {
      version: 2,
      publishedAt: "2026-12-20T00:00:00.000Z",
    });

    assert.match(html, /Amina &lt;Test&gt; O&#39;Connor/);
    assert.match(html, /Tutorial 1/);
    assert.match(html, /Half-Yearly/);
    assert.match(html, /Yearly/);
    assert.match(html, /120 \/ 300/);
    assert.match(html, /<td>0<\/td>/);
    assert.match(html, /<td>&mdash;<\/td>/);
    assert.match(html, /badge-fail/);
    assert.match(html, /v2/);
  });
});
