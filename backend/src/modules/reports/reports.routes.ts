import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireAdmin, requireTeacherOrAdmin } from "../../middleware/authorize.js";
import {
  getAdmitCardsHtmlController,
  getAdmitCardsPreviewController,
  getReportCardHtmlController,
  getReportCardPdfController,
} from "./reports.controller.js";

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireTeacherOrAdmin);

reportsRouter.get("/enrollments/:enrollmentId/report-card.html", getReportCardHtmlController);
reportsRouter.get("/enrollments/:enrollmentId/report-card.pdf", getReportCardPdfController);

// Mini Admit Card generation is strictly Admin-only
reportsRouter.get("/admit-cards/preview", requireAdmin, getAdmitCardsPreviewController);
reportsRouter.get("/admit-cards.html", requireAdmin, getAdmitCardsHtmlController);
