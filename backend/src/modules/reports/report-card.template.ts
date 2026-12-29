import type { ComputedStudentResult } from "../results/results.calculator.js";

export interface ReportCardSnapshot {
  enrollment: {
    id: string;
    rollNumber: number | null;
    student: {
      id: string;
      studentCode: string;
      fullName: string;
    };
    schoolClass: {
      id: string;
      name: string;
    };
    academicYear: {
      id: string;
      year: number;
      name: string;
    };
  };
  result: ComputedStudentResult;
}

export interface ReportCardMeta {
  version: number;
  publishedAt: string | null;
  schoolName?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatMark(value: number | null): string {
  return value === null ? "&mdash;" : String(value);
}

export function renderReportCardHtml(
  snapshot: ReportCardSnapshot,
  meta: ReportCardMeta
): string {
  const { enrollment, result } = snapshot;
  const schoolName = meta.schoolName ?? "Nababer Bag Model High School";
  const publishedDate = meta.publishedAt
    ? new Date(meta.publishedAt).toISOString().slice(0, 10)
    : "Draft Preview";

  const rowsHtml = result.subjects
    .map((subject) => {
      const byType = new Map(subject.assessments.map((a) => [a.examType, a.obtainedMarks]));
      const failBadge =
        subject.isPassing === false ? ` <span class="badge-fail">Fail</span>` : "";

      return `
        <tr>
          <td class="text-left">${escapeHtml(subject.subjectName)}${failBadge}</td>
          <td>${formatMark(byType.get("TUTORIAL_1") ?? null)}</td>
          <td>${formatMark(byType.get("TUTORIAL_2") ?? null)}</td>
          <td>${formatMark(byType.get("HALF_YEARLY") ?? null)}</td>
          <td>${formatMark(byType.get("TUTORIAL_3") ?? null)}</td>
          <td>${formatMark(byType.get("TUTORIAL_4") ?? null)}</td>
          <td>${formatMark(byType.get("YEARLY") ?? null)}</td>
          <td class="font-semibold">${subject.obtainedTotal} / ${subject.maxTotal}</td>
          <td>${subject.percentage === null ? "&mdash;" : `${subject.percentage.toFixed(2)}%`}</td>
          <td>${subject.letterGrade ? escapeHtml(subject.letterGrade) : "&mdash;"}</td>
        </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Report Card — ${escapeHtml(enrollment.student.fullName)}</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      background: #ffffff;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .header h1 { margin: 0; font-size: 22px; letter-spacing: 0.02em; }
    .header p { margin: 4px 0 0; font-size: 13px; color: #475569; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px 16px;
      font-size: 12px;
      margin-bottom: 16px;
      padding: 10px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
    }
    .meta-label { color: #64748b; display: block; font-size: 11px; }
    .meta-value { font-weight: 600; word-break: break-word; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 6px; text-align: center; }
    thead th { background: #f1f5f9; font-weight: 600; }
    .text-left { text-align: left; }
    .font-semibold { font-weight: 600; }
    .badge-fail {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 5px;
      font-size: 10px;
      border-radius: 4px;
      background: #fee2e2;
      color: #991b1b;
      font-weight: 600;
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
      margin-top: 16px;
      font-size: 12px;
    }
    .summary-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .footer {
      margin-top: 24px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #64748b;
    }
    .sig { border-top: 1px solid #94a3b8; padding-top: 4px; min-width: 160px; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(schoolName)}</h1>
    <p>Student Progress Report Card — Academic Year ${escapeHtml(enrollment.academicYear.name)}</p>
  </div>

  <div class="meta-grid">
    <div><span class="meta-label">Student Name</span><span class="meta-value">${escapeHtml(enrollment.student.fullName)}</span></div>
    <div><span class="meta-label">Student Code</span><span class="meta-value">${escapeHtml(enrollment.student.studentCode)}</span></div>
    <div><span class="meta-label">Class</span><span class="meta-value">${escapeHtml(enrollment.schoolClass.name)}</span></div>
    <div><span class="meta-label">Roll Number</span><span class="meta-value">${enrollment.rollNumber ?? "&mdash;"}</span></div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="text-left">Subject</th>
        <th>Tutorial 1<br /><small>(25)</small></th>
        <th>Tutorial 2<br /><small>(25)</small></th>
        <th>Half-Yearly<br /><small>(100)</small></th>
        <th>Tutorial 3<br /><small>(25)</small></th>
        <th>Tutorial 4<br /><small>(25)</small></th>
        <th>Yearly<br /><small>(100)</small></th>
        <th>Total<br /><small>(300)</small></th>
        <th>%</th>
        <th>Grade</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="summary">
    <div class="summary-card">
      <span class="meta-label">Overall Total</span>
      <span class="meta-value">${result.totalObtainedMarks} / ${result.totalMaxMarks}</span>
    </div>
    <div class="summary-card">
      <span class="meta-label">Overall Percentage</span>
      <span class="meta-value">${result.percentage === null ? "&mdash;" : `${result.percentage.toFixed(2)}%`}</span>
    </div>
    <div class="summary-card">
      <span class="meta-label">Overall Grade / GPA</span>
      <span class="meta-value">${result.overallLetterGrade ?? "&mdash;"}${result.overallGpa !== null ? ` (${result.overallGpa.toFixed(2)})` : ""}</span>
    </div>
    <div class="summary-card">
      <span class="meta-label">Status</span>
      <span class="meta-value">${
        result.isIncomplete
          ? `Incomplete (${result.missingEntriesCount} missing)`
          : result.hasFailedSubject
            ? "Fail"
            : "Pass"
      }${result.meritPosition !== null ? ` &bull; Merit: #${result.meritPosition}` : ""}</span>
    </div>
  </div>

  <div class="footer">
    <div>Published Version: v${meta.version} &bull; Date: ${escapeHtml(publishedDate)}</div>
    <div class="sig">Class Teacher</div>
    <div class="sig">Head Teacher / Principal</div>
  </div>
</body>
</html>`;
}
