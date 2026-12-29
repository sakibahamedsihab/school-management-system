import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireTeacherOrAdmin } from "../../middleware/authorize.js";
import {
  getReportCardHtmlController,
  getReportCardPdfController,
} from "./reports.controller.js";

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireTeacherOrAdmin);

reportsRouter.get("/enrollments/:enrollmentId/report-card.html", getReportCardHtmlController);
reportsRouter.get("/enrollments/:enrollmentId/report-card.pdf", getReportCardPdfController);
