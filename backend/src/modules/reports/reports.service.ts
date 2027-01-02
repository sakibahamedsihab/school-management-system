import type { ExamType } from "../../generated/prisma/enums.js";
import { SCHOOL_INFO } from "../../config/school.js";
import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import { compareStudentIds } from "../../lib/student-sort.js";
import type { AuthContext } from "../../middleware/auth.js";
import { assertCanAccessClassAttendance, isAdmin } from "../assignments/authorization.service.js";
import {
  buildAdmitCardList,
  EXAM_LABELS_BN,
  getClassLabelBn,
  paginateCards,
  renderAdmitCardsHtml,
  toBengaliDigits,
} from "./admit-card.template.js";
import { renderReportCardHtml, type ReportCardSnapshot } from "./report-card.template.js";

const VALID_EXAM_TYPES: Set<string> = new Set([
  "TUTORIAL_1",
  "TUTORIAL_2",
  "HALF_YEARLY",
  "TUTORIAL_3",
  "TUTORIAL_4",
  "YEARLY",
]);

function assertValidExamType(value: string): ExamType {
  if (!VALID_EXAM_TYPES.has(value)) {
    throw new AppError(400, "INVALID_EXAM_TYPE", "Invalid exam type selected");
  }
  return value as ExamType;
}

export async function getAdmitCardsPreviewData(params: {
  examType: string;
  academicYearId: string;
  schoolClassId: string;
}) {
  const examType = assertValidExamType(params.examType);
  const prisma = getPrisma();

  const [academicYear, schoolClass, enrollments] = await Promise.all([
    prisma.academicYear.findUnique({
      where: { id: params.academicYearId },
      select: { id: true, year: true, name: true },
    }),
    prisma.schoolClass.findUnique({
      where: { id: params.schoolClassId },
      select: { id: true, name: true },
    }),
    prisma.enrollment.findMany({
      where: {
        academicYearId: params.academicYearId,
        schoolClassId: params.schoolClassId,
        status: "ACTIVE",
        student: { isActive: true },
      },
      include: {
        student: {
          select: { id: true, studentCode: true, fullName: true },
        },
        schoolClass: {
          select: { name: true },
        },
      },
      orderBy: [{ student: { studentCode: "asc" } }, { studentId: "asc" }],
    }),
  ]);

  if (!academicYear) {
    throw new AppError(404, "ACADEMIC_YEAR_NOT_FOUND", "Academic year not found");
  }
  if (!schoolClass) {
    throw new AppError(404, "CLASS_NOT_FOUND", "School class not found");
  }

  const cards = buildAdmitCardList(
    [...enrollments].sort((a, b) => compareStudentIds(a.student, b.student)).map((enrollment) => ({
      enrollmentId: enrollment.id,
      studentId: enrollment.student.id,
      studentCode: enrollment.student.studentCode,
      fullName: enrollment.student.fullName,
      className: enrollment.schoolClass.name,
      rollNumber: enrollment.rollNumber,
    }))
  );

  const pages = paginateCards(cards, 10);

  return {
    schoolNameBn: SCHOOL_INFO.nameBn,
    examType,
    examLabelBn: EXAM_LABELS_BN[examType],
    academicYear: {
      id: academicYear.id,
      name: academicYear.name,
      nameBn: toBengaliDigits(academicYear.name),
    },
    schoolClass: {
      id: schoolClass.id,
      name: schoolClass.name,
      nameBn: getClassLabelBn(schoolClass.name),
    },
    totalStudents: cards.length,
    totalPages: pages.length,
    missingDataCount: cards.filter((c) => c.hasMissingData).length,
    cards,
  };
}

export async function getAdmitCardsPrintHtml(params: {
  examType: string;
  academicYearId: string;
  schoolClassId: string;
}) {
  const data = await getAdmitCardsPreviewData(params);
  if (data.cards.length === 0) {
    throw new AppError(
      404,
      "NO_STUDENTS_FOUND",
      "Selected class has no active students for admit card generation"
    );
  }

  const html = renderAdmitCardsHtml({
    schoolNameBn: data.schoolNameBn,
    examType: data.examType,
    academicYearName: data.academicYear.name,
    cards: data.cards,
  });

  return { html, totalStudents: data.totalStudents, totalPages: data.totalPages };
}

export async function getPublishedReportCardHtml(
  auth: AuthContext,
  enrollmentId: string,
  version?: number
) {
  const prisma = getPrisma();

  const published = await prisma.publishedResult.findFirst({
    where: {
      enrollmentId,
      ...(version !== undefined ? { version } : { status: "PUBLISHED" }),
    },
    orderBy: { version: "desc" },
    include: {
      enrollment: {
        select: { schoolClassId: true, academicYearId: true },
      },
    },
  });

  if (!published) {
    throw new AppError(
      404,
      "PUBLISHED_RESULT_NOT_FOUND",
      "No published result snapshot found for this enrollment"
    );
  }

  // Authorize: Admin or assigned class teacher for the enrollment's class/year
  if (!isAdmin(auth)) {
    await assertCanAccessClassAttendance(
      auth,
      published.enrollment.schoolClassId,
      published.enrollment.academicYearId
    );
  }

  const snapshot = published.snapshotJson as unknown as ReportCardSnapshot;
  const html = renderReportCardHtml(
    {
      ...snapshot,
      result: {
        ...snapshot.result,
        meritPosition: published.meritPosition ?? snapshot.result.meritPosition,
      },
    },
    {
      version: published.version,
      publishedAt: published.publishedAt ? published.publishedAt.toISOString() : null,
    }
  );

  return {
    version: published.version,
    studentCode: snapshot.enrollment.student.studentCode,
    html,
  };
}
