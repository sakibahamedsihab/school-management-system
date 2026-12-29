"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  IdCard,
  Loader2,
  Printer,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import { useAuth } from "@/features/auth/auth-context";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass } from "@/lib/types";

type ExamType =
  | "TUTORIAL_1"
  | "TUTORIAL_2"
  | "HALF_YEARLY"
  | "TUTORIAL_3"
  | "TUTORIAL_4"
  | "YEARLY";

const EXAM_OPTIONS: { value: ExamType; labelBn: string }[] = [
  { value: "TUTORIAL_1", labelBn: "টিউটোরিয়াল-১ পরীক্ষা" },
  { value: "TUTORIAL_2", labelBn: "টিউটোরিয়াল-২ পরীক্ষা" },
  { value: "HALF_YEARLY", labelBn: "অর্ধবার্ষিক পরীক্ষা" },
  { value: "TUTORIAL_3", labelBn: "টিউটোরিয়াল-৩ পরীক্ষা" },
  { value: "TUTORIAL_4", labelBn: "টিউটোরিয়াল-৪ পরীক্ষা" },
  { value: "YEARLY", labelBn: "বার্ষিক পরীক্ষা" },
];

interface AdmitCardData {
  enrollmentId: string;
  studentId: string;
  fullName: string;
  classLabelBn: string;
  rollDigits: string | null;
  rollLabelBn: string;
  hasMissingData: boolean;
}

interface AdmitCardsPreviewResponse {
  schoolNameBn: string;
  examType: ExamType;
  examLabelBn: string;
  academicYear: { id: string; name: string; nameBn: string };
  schoolClass: { id: string; name: string; nameBn: string };
  totalStudents: number;
  totalPages: number;
  missingDataCount: number;
  cards: AdmitCardData[];
}

function paginateCards<T>(items: T[], perPage = 10): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) {
    pages.push(items.slice(i, i + perPage));
  }
  return pages;
}

export default function AdmitCardsPage() {
  const { isAdmin, loading: authLoading } = useAuth();

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [examType, setExamType] = useState<ExamType>("HALF_YEARLY");
  const [academicYearId, setAcademicYearId] = useState("");
  const [schoolClassId, setSchoolClassId] = useState("");

  const [preview, setPreview] = useState<AdmitCardsPreviewResponse | null>(null);
  const [viewMode, setViewMode] = useState<"preview" | "list">("preview");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    Promise.all([
      apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years"),
      apiRequest<ApiSuccess<{ items: SchoolClass[] }>>("/classes"),
    ])
      .then(([yRes, cRes]) => {
        setYears(yRes.data.items);
        setClasses(cRes.data.items);
        const activeYear = yRes.data.items.find((y) => y.isActive) ?? yRes.data.items[0];
        if (activeYear) setAcademicYearId(activeYear.id);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "তথ্য লোড করা যায়নি");
      });
  }, [isAdmin]);

  const loadPreview = useCallback(async () => {
    if (!isAdmin || !examType || !academicYearId || !schoolClassId) {
      setPreview(null);
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const qs = new URLSearchParams({ examType, academicYearId, schoolClassId });
      const res = await apiRequest<ApiSuccess<AdmitCardsPreviewResponse>>(
        `/reports/admit-cards/preview?${qs.toString()}`
      );
      setPreview(res.data);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "প্রবেশপত্রের তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, examType, academicYearId, schoolClassId]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  async function handleConfirmGenerate() {
    if (!preview || preview.cards.length === 0) return;
    setGenerating(true);
    setError(null);
    setMessage(null);

    try {
      const qs = new URLSearchParams({ examType, academicYearId, schoolClassId });
      const response = await fetch(`${API_BASE_URL}/reports/admit-cards.html?${qs.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });

      if (!response.ok) {
        let msg = "প্রবেশপত্র তৈরি করা যায়নি";
        try {
          const payload = (await response.json()) as { error?: { message?: string } };
          if (payload.error?.message) msg = payload.error.message;
        } catch {
          // keep fallback message
        }
        throw new Error(msg);
      }

      const html = await response.text();
      setShowConfirm(false);

      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
        setMessage(
          `প্রবেশপত্র প্রস্তুত! (${preview.totalStudents} জন শিক্ষার্থী, ${preview.totalPages} পৃষ্ঠা)। নতুন উইন্ডো থেকে "প্রিন্ট / PDF সংরক্ষণ করুন" বাটনে ক্লিক করুন।`
        );
      } else {
        // Fallback if popup is blocked: trigger standalone HTML download
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `admit-cards-${examType.toLowerCase()}.html`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setMessage(
          `প্রবেশপত্র ফাইল ডাউনলোড হয়েছে (${preview.totalStudents} জন, ${preview.totalPages} পৃষ্ঠা)। ফাইলটি খুলে প্রিন্ট / PDF সংরক্ষণ করুন।`
        );
      }
    } catch (err) {
      setShowConfirm(false);
      setError(err instanceof Error ? err.message : "প্রবেশপত্র তৈরি করা যায়নি");
    } finally {
      setGenerating(false);
    }
  }

  if (!authLoading && !isAdmin) {
    return (
      <AppShell title="প্রবেশপত্র" icon={<IdCard className="h-6 w-6 text-indigo-600" />}>
        <div className="rounded-3xl border border-red-200 bg-red-50 p-10 text-center text-sm font-bold text-red-700">
          এই পেজটি শুধুমাত্র Admin-এর জন্য সংরক্ষিত।
        </div>
      </AppShell>
    );
  }

  const pages = preview ? paginateCards(preview.cards, 10) : [];

  return (
    <AppShell
      title="প্রবেশপত্র (Admit Cards)"
      icon={<IdCard className="h-6 w-6 text-indigo-600" />}
    >
      {/* Controls */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.2fr_0.9fr_1fr_auto]">
        <div>
          <label htmlFor="admit-exam" className="mb-1 block text-xs font-bold text-slate-600">
            পরীক্ষার নাম *
          </label>
          <select
            id="admit-exam"
            value={examType}
            onChange={(e) => setExamType(e.target.value as ExamType)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
          >
            {EXAM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelBn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admit-year" className="mb-1 block text-xs font-bold text-slate-600">
            শিক্ষাবর্ষ *
          </label>
          <select
            id="admit-year"
            value={academicYearId}
            onChange={(e) => setAcademicYearId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="admit-class" className="mb-1 block text-xs font-bold text-slate-600">
            শ্রেণি *
          </label>
          <select
            id="admit-class"
            value={schoolClassId}
            onChange={(e) => setSchoolClassId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900"
          >
            <option value="">শ্রেণি নির্বাচন করুন...</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            disabled={!preview || preview.cards.length === 0 || generating}
            onClick={() => setShowConfirm(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 lg:w-auto"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Printer className="h-4 w-4" />
            )}
            PDF ডাউনলোড / প্রিন্ট
          </button>
        </div>
      </div>

      {/* Feedback */}
      {message ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      ) : null}

      {/* Empty / Prompt State */}
      {!schoolClassId ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center text-slate-400">
          <IdCard className="h-14 w-14" />
          <p className="mt-3 text-sm font-bold text-slate-600">
            প্রবেশপত্র তৈরি করতে উপরের Dropdown থেকে শ্রেণি নির্বাচন করুন
          </p>
        </div>
      ) : loading ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-white p-10 text-sm font-semibold text-slate-500 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          শিক্ষার্থীদের তথ্য লোড হচ্ছে...
        </div>
      ) : preview && preview.cards.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center text-slate-400">
          <Users className="h-14 w-14" />
          <p className="mt-3 text-sm font-bold text-slate-600">
            নির্বাচিত শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই
          </p>
        </div>
      ) : preview ? (
        <div className="mt-4 space-y-4">
          {/* Summary + View Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-indigo-700">
                মোট শিক্ষার্থী: {preview.totalStudents} জন
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
                মোট পৃষ্ঠা: {preview.totalPages} টি (প্রতি পৃষ্ঠায় ১০টি)
              </span>
              {preview.missingDataCount > 0 ? (
                <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1.5 text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  অসম্পূর্ণ তথ্য: {preview.missingDataCount} জন
                </span>
              ) : null}
            </div>

            <div className="flex rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === "preview"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                প্রিভিউ
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  viewMode === "list"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                তালিকা
              </button>
            </div>
          </div>

          {viewMode === "list" ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                      <th className="px-4 py-3">রোল নম্বর</th>
                      <th className="px-4 py-3">শিক্ষার্থীর নাম</th>
                      <th className="px-4 py-3">শ্রেণি</th>
                      <th className="px-4 py-3">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.cards.map((card) => (
                      <tr key={card.studentId}>
                        <td className="px-4 py-3 font-bold text-slate-900">{card.rollLabelBn}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{card.fullName}</td>
                        <td className="px-4 py-3 text-slate-700">{card.classLabelBn}</td>
                        <td className="px-4 py-3">
                          {card.hasMissingData ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                              তথ্য অসম্পূর্ণ
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                              প্রস্তুত
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Scaled A4 Portrait 2×5 Grid Preview */
            <div className="space-y-6">
              {pages.map((pageCards, pageIndex) => (
                <div
                  key={`page-${pageIndex + 1}`}
                  className="overflow-hidden rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>পৃষ্ঠা {pageIndex + 1} / {pages.length}</span>
                    <span>A4 Portrait • {pageCards.length}টি প্রবেশপত্র</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {pageCards.map((card) => (
                      <div
                        key={card.studentId}
                        className="flex flex-col justify-between rounded border border-dashed border-slate-500 bg-white p-3"
                      >
                        <div className="border-b border-slate-300 pb-2 text-center">
                          <p className="text-sm font-bold text-slate-900">
                            {preview.schoolNameBn}
                          </p>
                          <span className="mt-1 inline-block rounded border border-slate-700 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-900">
                            পরীক্ষার প্রবেশপত্র
                          </span>
                          <p className="mt-1 text-xs font-semibold text-slate-600">
                            {preview.examLabelBn} - {preview.academicYear.nameBn}
                          </p>
                        </div>

                        <div className="my-2.5 space-y-1.5 text-xs">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-semibold text-slate-600">শিক্ষার্থীর নাম:</span>
                            <span className="font-bold text-slate-900">{card.fullName}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-semibold text-slate-600">শ্রেণি:</span>
                              <span className="font-bold text-slate-900">{card.classLabelBn}</span>
                            </div>
                            <div className="rounded border border-slate-400 bg-slate-50 px-2 py-0.5">
                              <span className="font-semibold text-slate-600">রোল নম্বর: </span>
                              <span className="text-sm font-bold text-slate-900">
                                {card.rollLabelBn}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-4">
                          <span className="min-w-[120px] border-t border-slate-600 pt-1 text-center text-[11px] font-semibold text-slate-600">
                            প্রধান শিক্ষকের স্বাক্ষর
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <ConfirmModal
        open={showConfirm}
        title="প্রবেশপত্র তৈরি করবেন?"
        description={
          preview
            ? `${preview.schoolClass.nameBn} • ${preview.examLabelBn} (${preview.academicYear.nameBn}) — মোট ${preview.totalStudents} জন শিক্ষার্থী, ${preview.totalPages}টি A4 পৃষ্ঠা।`
            : undefined
        }
        confirmLabel="হ্যাঁ, তৈরি করুন"
        cancelLabel="বাতিল"
        variant="primary"
        loading={generating}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleConfirmGenerate}
      />
    </AppShell>
  );
}
