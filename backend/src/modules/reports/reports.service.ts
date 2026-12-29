import { AppError } from "../../lib/errors.js";
import { getPrisma } from "../../lib/prisma.js";
import type { AuthContext } from "../../middleware/auth.js";
import { assertCanAccessClassAttendance, isAdmin } from "../assignments/authorization.service.js";
import { renderReportCardHtml, type ReportCardSnapshot } from "./report-card.template.js";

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
