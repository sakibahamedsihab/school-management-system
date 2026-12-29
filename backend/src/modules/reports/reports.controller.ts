import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors.js";
import {
  getAdmitCardsPreviewData,
  getAdmitCardsPrintHtml,
  getPublishedReportCardHtml,
} from "./reports.service.js";

function readAdmitCardQuery(query: Record<string, unknown>) {
  const examType = String(query.examType ?? "").trim();
  const academicYearId = String(query.academicYearId ?? "").trim();
  const schoolClassId = String(query.schoolClassId ?? "").trim();

  if (!examType || !academicYearId || !schoolClassId) {
    throw new AppError(
      400,
      "MISSING_QUERY_PARAMS",
      "examType, academicYearId, and schoolClassId are required"
    );
  }

  return { examType, academicYearId, schoolClassId };
}

export const getAdmitCardsPreviewController: RequestHandler = async (req, res) => {
  const params = readAdmitCardQuery(req.query as Record<string, unknown>);
  const data = await getAdmitCardsPreviewData(params);
  res.status(200).json({ success: true, data });
};

export const getAdmitCardsHtmlController: RequestHandler = async (req, res) => {
  const params = readAdmitCardQuery(req.query as Record<string, unknown>);
  const { html } = await getAdmitCardsPrintHtml(params);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
};

export const getReportCardHtmlController: RequestHandler = async (req, res) => {
  const versionParam = req.query.version;
  const version =
    typeof versionParam === "string" && /^\d+$/.test(versionParam)
      ? Number(versionParam)
      : undefined;

  const { html } = await getPublishedReportCardHtml(
    req.auth!,
    String(req.params.enrollmentId),
    version
  );

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
};

export const getReportCardPdfController: RequestHandler = async (req, _res) => {
  // Ensure authorization & snapshot existence are checked before reporting PDF engine status
  await getPublishedReportCardHtml(req.auth!, String(req.params.enrollmentId));

  throw new AppError(
    501,
    "PDF_ENGINE_NOT_INSTALLED",
    "Server-side PDF rendering (Playwright/Puppeteer) is not installed yet. Use the .html endpoint with browser Print-to-PDF, or install Playwright Chromium."
  );
};
