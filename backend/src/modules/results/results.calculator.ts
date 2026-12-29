import type { ExamType } from "../../generated/prisma/enums.js";

export const EXAM_SEQUENCE: { type: ExamType; label: string; defaultMax: number }[] = [
  { type: "TUTORIAL_1", label: "Tutorial 1", defaultMax: 25 },
  { type: "TUTORIAL_2", label: "Tutorial 2", defaultMax: 25 },
  { type: "HALF_YEARLY", label: "Half-Yearly", defaultMax: 100 },
  { type: "TUTORIAL_3", label: "Tutorial 3", defaultMax: 25 },
  { type: "TUTORIAL_4", label: "Tutorial 4", defaultMax: 25 },
  { type: "YEARLY", label: "Yearly", defaultMax: 100 },
];

export interface SubjectAssessmentInput {
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  assessments: {
    examType: ExamType;
    maxMarks: number;
    // null means missing/unentered — distinct from genuine 0
    obtainedMarks: number | null;
  }[];
}

export interface GradeBandInput {
  letterGrade: string;
  gradePoint: number;
  minPercentage: number;
  maxPercentage: number;
  isPassing: boolean;
}

export interface GradingPolicyInput {
  id: string;
  name: string;
  isConfirmed: boolean;
  bands: GradeBandInput[];
}

export interface ComputedSubjectResult {
  subjectId: string;
  subjectName: string;
  subjectCode: string | null;
  assessments: {
    examType: ExamType;
    maxMarks: number;
    obtainedMarks: number | null;
  }[];
  obtainedTotal: number;
  maxTotal: number;
  percentage: number | null;
  isIncomplete: boolean;
  letterGrade: string | null;
  gradePoint: number | null;
  isPassing: boolean | null;
}

export interface ComputedStudentResult {
  subjectCount: number;
  totalObtainedMarks: number;
  totalMaxMarks: number;
  percentage: number | null;
  isIncomplete: boolean;
  missingEntriesCount: number;
  hasFailedSubject: boolean;
  overallLetterGrade: string | null;
  overallGpa: number | null;
  gradingPolicyApplied: { id: string; name: string } | null;
  meritPosition: number | null;
  subjects: ComputedSubjectResult[];
}

function matchGradeBand(
  percentage: number,
  bands: GradeBandInput[]
): GradeBandInput | null {
  return (
    bands.find(
      (band) => percentage >= band.minPercentage && percentage <= band.maxPercentage
    ) ?? null
  );
}

/**
 * Pure, deterministic result calculation:
 * - Simple addition across all six assessments without weighting.
 * - Dynamic totals based on actual configured subjects (never hard-coded to 6 or 1800).
 * - Never suppresses a student's result when a subject is failed.
 * - Applies grading bands ONLY when a confirmed school policy is provided.
 * - Leaves meritPosition null until merit/tie policy is approved.
 */
export function calculateStudentResult(
  subjectsInput: SubjectAssessmentInput[],
  policy: GradingPolicyInput | null
): ComputedStudentResult {
  const applyPolicy = policy !== null && policy.isConfirmed && policy.bands.length > 0;

  let totalObtainedMarks = 0;
  let totalMaxMarks = 0;
  let missingEntriesCount = 0;
  let hasFailedSubject = false;

  const subjects: ComputedSubjectResult[] = subjectsInput.map((subject) => {
    let obtainedTotal = 0;
    let maxTotal = 0;
    let subjectMissing = false;

    const assessments = EXAM_SEQUENCE.map((examDef) => {
      const found = subject.assessments.find((a) => a.examType === examDef.type);
      const maxMarks = found ? found.maxMarks : examDef.defaultMax;
      const obtainedMarks = found ? found.obtainedMarks : null;

      maxTotal += maxMarks;
      if (obtainedMarks === null) {
        subjectMissing = true;
        missingEntriesCount += 1;
      } else {
        obtainedTotal += obtainedMarks;
      }

      return {
        examType: examDef.type,
        maxMarks,
        obtainedMarks,
      };
    });

    totalObtainedMarks += obtainedTotal;
    totalMaxMarks += maxTotal;

    const percentage =
      !subjectMissing && maxTotal > 0
        ? Number(((obtainedTotal / maxTotal) * 100).toFixed(2))
        : null;

    const band =
      applyPolicy && percentage !== null ? matchGradeBand(percentage, policy.bands) : null;

    const isPassing = band ? band.isPassing : null;
    if (isPassing === false) {
      hasFailedSubject = true;
    }

    return {
      subjectId: subject.subjectId,
      subjectName: subject.subjectName,
      subjectCode: subject.subjectCode,
      assessments,
      obtainedTotal: Number(obtainedTotal.toFixed(2)),
      maxTotal,
      percentage,
      isIncomplete: subjectMissing,
      letterGrade: band ? band.letterGrade : null,
      gradePoint: band ? band.gradePoint : null,
      isPassing,
    };
  });

  const isIncomplete = missingEntriesCount > 0;
  const overallPercentage =
    !isIncomplete && totalMaxMarks > 0
      ? Number(((totalObtainedMarks / totalMaxMarks) * 100).toFixed(2))
      : null;

  // Overall GPA/grade only when policy is confirmed and all marks are present.
  // Exact fail-in-GPA treatment remains pending policy confirmation, so we do
  // not invent a fail override rule here.
  let overallGpa: number | null = null;
  let overallLetterGrade: string | null = null;
  if (applyPolicy && !isIncomplete && subjects.length > 0) {
    const allHaveGpa = subjects.every((s) => s.gradePoint !== null);
    if (allHaveGpa) {
      const sumGpa = subjects.reduce((acc, s) => acc + (s.gradePoint ?? 0), 0);
      overallGpa = Number((sumGpa / subjects.length).toFixed(2));
    }
    if (overallPercentage !== null) {
      overallLetterGrade = matchGradeBand(overallPercentage, policy.bands)?.letterGrade ?? null;
    }
  }

  return {
    subjectCount: subjects.length,
    totalObtainedMarks: Number(totalObtainedMarks.toFixed(2)),
    totalMaxMarks,
    percentage: overallPercentage,
    isIncomplete,
    missingEntriesCount,
    hasFailedSubject,
    overallLetterGrade,
    overallGpa,
    gradingPolicyApplied: applyPolicy ? { id: policy.id, name: policy.name } : null,
    // Populated by assignMeritPositions() across the class/year cohort
    meritPosition: null,
    subjects,
  };
}

export interface MeritCandidate {
  id: string;
  totalObtainedMarks: number;
}

/**
 * Standard competition ranking (1, 2, 2, 4) based on total obtained marks
 * across all subjects and all six assessments.
 */
export function assignMeritPositions(
  candidates: MeritCandidate[]
): Map<string, number> {
  const sorted = [...candidates].sort(
    (a, b) => b.totalObtainedMarks - a.totalObtainedMarks
  );

  const ranks = new Map<string, number>();
  let previousScore: number | null = null;
  let currentRank = 0;

  for (let i = 0; i < sorted.length; i += 1) {
    const item = sorted[i];
    if (previousScore === null || item.totalObtainedMarks !== previousScore) {
      currentRank = i + 1;
      previousScore = item.totalObtainedMarks;
    }
    ranks.set(item.id, currentRank);
  }

  return ranks;
}
