import type { ExamType } from "../../generated/prisma/enums.js";
import { SCHOOL_INFO } from "../../config/school.js";

export interface AdmitCardStudentInput {
  enrollmentId: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  className: string;
  rollNumber: number | null;
}

export interface AdmitCardData {
  enrollmentId: string;
  studentId: string;
  fullName: string;
  classLabelBn: string;
  rollDigits: string | null;
  rollLabelBn: string;
  hasMissingData: boolean;
}

export interface RenderAdmitCardsOptions {
  schoolNameBn?: string;
  examType: ExamType;
  academicYearName: string;
  cards: AdmitCardData[];
}

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const EXAM_LABELS_BN: Record<ExamType, string> = {
  TUTORIAL_1: "টিউটোরিয়াল-১ পরীক্ষা",
  TUTORIAL_2: "টিউটোরিয়াল-২ পরীক্ষা",
  HALF_YEARLY: "অর্ধবার্ষিক পরীক্ষা",
  TUTORIAL_3: "টিউটোরিয়াল-৩ পরীক্ষা",
  TUTORIAL_4: "টিউটোরিয়াল-৪ পরীক্ষা",
  YEARLY: "বার্ষিক পরীক্ষা",
};

const CLASS_LABELS_BN: Record<string, string> = {
  Play: "প্লে",
  Nursery: "নার্সারি",
  "Class 1": "১ম শ্রেণি",
  "Class 2": "২য় শ্রেণি",
  "Class 3": "৩য় শ্রেণি",
  "Class 4": "৪র্থ শ্রেণি",
  "Class 5": "৫ম শ্রেণি",
  "Class 6": "৬ষ্ঠ শ্রেণি",
  "Class 7": "৭ম শ্রেণি",
  "Class 8": "৮ম শ্রেণি",
  "Class 9": "৯ম শ্রেণি",
  "Class 10": "১০ম শ্রেণি",
};

export function toBengaliDigits(value: string): string {
  return value.replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

export function getClassLabelBn(className: string): string {
  return CLASS_LABELS_BN[className.trim()] ?? className;
}

/**
 * Derive the 2-digit Roll Number from the last two digits of Student ID.
 * Examples:
 *   "202501"     -> "01"
 *   "202502"     -> "02"
 *   "202510"     -> "10"
 *   "S-2026-003" -> "03"
 * Returns null if Student ID has no trailing digits.
 */
export function deriveRollNumberFromStudentCode(studentCode: string): string | null {
  const trimmed = studentCode.trim();
  const match = trimmed.match(/(\d+)$/);
  if (!match) {
    return null;
  }
  const digits = match[1];
  return digits.length >= 2 ? digits.slice(-2) : digits.padStart(2, "0");
}

export function buildAdmitCardList(inputs: AdmitCardStudentInput[]): AdmitCardData[] {
  const seenStudentIds = new Set<string>();
  const cards: AdmitCardData[] = [];

  for (const item of inputs) {
    // Prevent duplicate admit cards for the same student
    if (seenStudentIds.has(item.studentId)) {
      continue;
    }
    seenStudentIds.add(item.studentId);

    const rollDigits = deriveRollNumberFromStudentCode(item.studentCode);
    const trimmedName = item.fullName.trim();
    const classLabelBn = getClassLabelBn(item.className);
    const hasMissingData = !trimmedName || !item.className.trim() || rollDigits === null;

    cards.push({
      enrollmentId: item.enrollmentId,
      studentId: item.studentId,
      fullName: trimmedName || "—",
      classLabelBn: classLabelBn || "—",
      rollDigits,
      rollLabelBn: rollDigits ? toBengaliDigits(rollDigits) : "—",
      hasMissingData,
    });
  }

  // Sort by derived roll number ascending, then student name
  return cards.sort((a, b) => {
    if (a.rollDigits !== null && b.rollDigits !== null) {
      const cmp = a.rollDigits.localeCompare(b.rollDigits);
      if (cmp !== 0) return cmp;
    } else if (a.rollDigits !== null) {
      return -1;
    } else if (b.rollDigits !== null) {
      return 1;
    }
    return a.fullName.localeCompare(b.fullName);
  });
}

export function paginateCards<T>(items: T[], perPage = 10): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) {
    pages.push(items.slice(i, i + perPage));
  }
  return pages;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Render print-ready A4 Portrait HTML with strictly 10 mini admit cards per page
 * (2 columns × 5 rows). All labels are strictly in Bengali.
 * Excluded by spec: Student ID, School Logo, Exam Routine.
 */
export function renderAdmitCardsHtml(options: RenderAdmitCardsOptions): string {
  const schoolName = options.schoolNameBn ?? SCHOOL_INFO.nameBn;
  const examLabelBn = EXAM_LABELS_BN[options.examType];
  const yearLabelBn = toBengaliDigits(options.academicYearName);
  const pages = paginateCards(options.cards, 10);

  const pagesHtml = pages
    .map((pageCards) => {
      const cardsHtml = pageCards
        .map(
          (card) => `
      <div class="admit-card">
        <div class="card-header">
          <div class="school-name">${escapeHtml(schoolName)}</div>
          <div class="admit-title">পরীক্ষার প্রবেশপত্র</div>
          <div class="exam-line">${escapeHtml(examLabelBn)} - ${escapeHtml(yearLabelBn)}</div>
        </div>
        <div class="card-body">
          <div class="field-row">
            <span class="field-label">শিক্ষার্থীর নাম:</span>
            <span class="field-value student-name">${escapeHtml(card.fullName)}</span>
          </div>
          <div class="field-row split">
            <div class="field-inline">
              <span class="field-label">শ্রেণি:</span>
              <span class="field-value">${escapeHtml(card.classLabelBn)}</span>
            </div>
            <div class="field-inline roll-box">
              <span class="field-label">রোল নম্বর:</span>
              <span class="field-value roll-value">${escapeHtml(card.rollLabelBn)}</span>
            </div>
          </div>
        </div>
        <div class="card-footer">
          <div class="signature-line">প্রধান শিক্ষকের স্বাক্ষর</div>
        </div>
      </div>`
        )
        .join("");

      return `<section class="admit-page">${cardsHtml}</section>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>পরীক্ষার প্রবেশপত্র — ${escapeHtml(examLabelBn)} ${escapeHtml(yearLabelBn)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    html, body {
      margin: 0;
      padding: 0;
      font-family: "Noto Sans Bengali", "Hind Siliguri", "Kalpurush", "Nirmala UI", sans-serif;
      color: #0f172a;
      background: #ffffff;
    }

    .print-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      background: #f1f5f9;
      border-bottom: 1px solid #cbd5e1;
      font-size: 13px;
    }

    .print-btn {
      padding: 8px 16px;
      background: #2563eb;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }

    .admit-page {
      width: 194mm;
      height: 281mm;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-template-rows: repeat(5, 1fr);
      gap: 4mm;
      padding: 1mm;
      page-break-after: always;
      break-after: page;
    }

    .admit-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }

    .admit-card {
      border: 1.2px dashed #475569;
      border-radius: 4px;
      padding: 3.5mm 4mm 2.8mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      background: #ffffff;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .card-header {
      text-align: center;
      border-bottom: 0.8px solid #94a3b8;
      padding-bottom: 2mm;
    }

    .school-name {
      font-size: 11.5pt;
      font-weight: 700;
      line-height: 1.25;
      color: #0f172a;
    }

    .admit-title {
      display: inline-block;
      margin-top: 1.2mm;
      padding: 0.4mm 3mm;
      border: 0.8px solid #1e293b;
      border-radius: 3px;
      font-size: 8.5pt;
      font-weight: 700;
      background: #f8fafc;
    }

    .exam-line {
      margin-top: 1.2mm;
      font-size: 8.5pt;
      font-weight: 600;
      color: #334155;
    }

    .card-body {
      margin: 2mm 0;
      display: flex;
      flex-direction: column;
      gap: 2mm;
      font-size: 9pt;
      line-height: 1.3;
    }

    .field-row {
      display: flex;
      align-items: baseline;
      gap: 1.5mm;
    }

    .field-row.split {
      justify-content: space-between;
      align-items: center;
    }

    .field-inline {
      display: flex;
      align-items: baseline;
      gap: 1.5mm;
    }

    .field-label {
      font-weight: 600;
      color: #334155;
      white-space: nowrap;
    }

    .field-value {
      font-weight: 700;
      color: #0f172a;
    }

    .student-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .roll-box {
      padding: 0.5mm 2.2mm;
      border: 0.8px solid #64748b;
      border-radius: 3px;
      background: #f8fafc;
    }

    .roll-value {
      font-size: 10pt;
      font-weight: 700;
    }

    .card-footer {
      display: flex;
      justify-content: flex-end;
      padding-top: 5mm;
    }

    .signature-line {
      border-top: 0.8px solid #334155;
      padding-top: 0.8mm;
      font-size: 7.5pt;
      font-weight: 600;
      color: #334155;
      min-width: 34mm;
      text-align: center;
    }

    @media screen {
      body {
        background: #e2e8f0;
      }

      .admit-page {
        background: #ffffff;
        margin: 12px auto;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);
      }
    }

    @media print {
      .print-toolbar {
        display: none !important;
      }

      body {
        background: #ffffff;
      }

      .admit-page {
        margin: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <div>
      <strong>মোট প্রবেশপত্র:</strong> ${escapeHtml(toBengaliDigits(String(options.cards.length)))} টি &nbsp;|&nbsp;
      <strong>মোট পৃষ্ঠা:</strong> ${escapeHtml(toBengaliDigits(String(pages.length)))} টি (A4 Portrait)
    </div>
    <button type="button" class="print-btn" onclick="window.print()">প্রিন্ট / PDF সংরক্ষণ করুন</button>
  </div>
  ${pagesHtml}
</body>
</html>`;
}
