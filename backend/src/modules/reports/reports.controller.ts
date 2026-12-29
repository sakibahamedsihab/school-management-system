import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors.js";
import { getPublishedReportCardHtml } from "./reports.service.js";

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
