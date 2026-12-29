"use client";

import {
  Award,
  CheckCircle2,
  Eye,
  FileText,
  Printer,
  Send,
  Trophy,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import { useAuth } from "@/features/auth/auth-context";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass } from "@/lib/types";

interface EnrollmentRow {
  id: string;
  rollNumber: number | null;
  student: { id: string; studentCode: string; fullName: string };
}

interface PublishedResultItem {
  id: string;
  enrollmentId: string;
  version: number;
  status: string;
  totalObtainedMarks: string;
  totalMaxMarks: number;
  hasFailedSubject: boolean;
  isIncomplete: boolean;
  meritPosition: number | null;
}

interface PreviewData {
  enrollment: {
    id: string;
    rollNumber: number | null;
    student: { fullName: string; studentCode: string };
    schoolClass: { name: string };
    academicYear: { name: string };
  };
  result: {
    totalObtainedMarks: number;
    totalMaxMarks: number;
    percentage: number | null;
    isIncomplete: boolean;
    missingEntriesCount: number;
    hasFailedSubject: boolean;
    overallLetterGrade: string | null;
    overallGpa: number | null;
    subjects: {
      subjectId: string;
      subjectName: string;
      obtainedTotal: number;
      maxTotal: number;
      percentage: number | null;
      letterGrade: string | null;
      isPassing: boolean | null;
      assessments: { examType: string; obtainedMarks: number | null }[];
    }[];
  };
}

export default function ResultsPage() {
  const { isAdmin } = useAuth();
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [academicYearId, setAcademicYearId] = useState("");
  const [schoolClassId, setSchoolClassId] = useState("");
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [publishedMap, setPublishedMap] = useState<Record<string, PublishedResultItem>>({});
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [allowIncomplete, setAllowIncomplete] = useState(false);
  const [publishTarget, setPublishTarget] = useState<{
    enrollmentId: string;
    studentName: string;
    isRepublish: boolean;
  } | null>(null);
  const [showMeritModal, setShowMeritModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years"),
      apiRequest<ApiSuccess<{ items: SchoolClass[] }>>("/classes"),
    ])
      .then(([yRes, cRes]) => {
        setYears(yRes.data.items);
        setClasses(cRes.data.items);
        const activeYear = yRes.data.items.find((y) => y.isActive) ?? yRes.data.items[0];
        const class1 =
          cRes.data.items.find((c) => c.code === "CLASS_1") ?? cRes.data.items[0];
        if (activeYear) setAcademicYearId(activeYear.id);
        if (class1) setSchoolClassId(class1.id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  const loadClassResults = useCallback(async () => {
    if (!schoolClassId || !academicYearId) return;
    setError(null);
    try {
      const [enrRes, pubRes] = await Promise.all([
        apiRequest<ApiSuccess<{ items: EnrollmentRow[] }>>(
          `/enrollments?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}`
        ),
        apiRequest<ApiSuccess<{ items: PublishedResultItem[] }>>(
          `/results?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}`
        ),
      ]);
      setEnrollments(enrRes.data.items);
      const map: Record<string, PublishedResultItem> = {};
      for (const item of pubRes.data.items) {
        if (item.status === "PUBLISHED" && !map[item.enrollmentId]) {
          map[item.enrollmentId] = item;
        }
      }
      setPublishedMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load results");
    }
  }, [schoolClassId, academicYearId]);

  useEffect(() => {
    void loadClassResults();
  }, [loadClassResults]);

  async function handlePreview(enrollmentId: string) {
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<ApiSuccess<PreviewData>>(`/results/preview/${enrollmentId}`);
      setPreview(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not preview");
    }
  }

  async function confirmPublish() {
    if (!publishTarget) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/results/publish", {
        method: "POST",
        body: JSON.stringify({ enrollmentId: publishTarget.enrollmentId, allowIncomplete }),
      });
      setMessage(`Published result for ${publishTarget.studentName}!`);
      setPublishTarget(null);
      await loadClassResults();
    } catch (err) {
      setPublishTarget(null);
      setError(err instanceof Error ? err.message : "Could not publish");
    } finally {
      setBusy(false);
    }
  }

  async function confirmRankMerit() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<ApiSuccess<{ updatedCount: number }>>(
        "/results/merit/recalculate",
        {
          method: "POST",
          body: JSON.stringify({ schoolClassId, academicYearId }),
        }
      );
      setMessage(`Ranked ${res.data.updatedCount} student(s)!`);
      setShowMeritModal(false);
      await loadClassResults();
    } catch (err) {
      setShowMeritModal(false);
      setError(err instanceof Error ? err.message : "Could not rank merit");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title="Results" icon={<Trophy className="h-6 w-6 text-amber-600" />}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <select
            value={schoolClassId}
            onChange={(e) => setSchoolClassId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={academicYearId}
            onChange={(e) => setAcademicYearId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
        </div>

        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={allowIncomplete}
                onChange={(e) => setAllowIncomplete(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              Allow missing marks
            </label>
            <button
              type="button"
              onClick={() => setShowMeritModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-600"
            >
              <Award className="h-4 w-4" />
              Rank Merit
            </button>
          </div>
        ) : null}
      </div>

      {message ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      <div className="mt-4 space-y-2.5">
        {enrollments.map((enr) => {
          const pub = publishedMap[enr.id];
          return (
            <div
              key={enr.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-700">
                  {enr.rollNumber ?? "-"}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{enr.student.fullName}</p>
                  <p className="text-xs font-semibold text-slate-500">
                    {pub
                      ? `${pub.totalObtainedMarks}/${pub.totalMaxMarks}${
                          pub.meritPosition ? ` • Merit #${pub.meritPosition}` : ""
                        }${pub.hasFailedSubject ? " • Fail" : " • Pass"}`
                      : "Not published"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePreview(enr.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Eye className="h-4 w-4" />
                  Preview
                </button>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPublishTarget({
                        enrollmentId: enr.id,
                        studentName: enr.student.fullName,
                        isRepublish: Boolean(pub),
                      })
                    }
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <Send className="h-4 w-4" />
                    {pub ? "Republish" : "Publish"}
                  </button>
                ) : null}

                {pub ? (
                  <a
                    href={`${API_BASE_URL}/reports/enrollments/${enr.id}/report-card.html?version=${pub.version}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Printer className="h-4 w-4" />
                    Report Card
                  </a>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {preview ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  {preview.enrollment.student.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-center text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="p-2 text-left">Subject</th>
                    <th className="p-2">T1</th>
                    <th className="p-2">T2</th>
                    <th className="p-2">HY</th>
                    <th className="p-2">T3</th>
                    <th className="p-2">T4</th>
                    <th className="p-2">Yearly</th>
                    <th className="p-2">Total</th>
                    <th className="p-2">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.result.subjects.map((sub) => {
                    const map = new Map(sub.assessments.map((a) => [a.examType, a.obtainedMarks]));
                    return (
                      <tr key={sub.subjectId}>
                        <td className="p-2 text-left font-semibold text-slate-900">
                          {sub.subjectName}
                        </td>
                        <td className="p-2">{map.get("TUTORIAL_1") ?? "—"}</td>
                        <td className="p-2">{map.get("TUTORIAL_2") ?? "—"}</td>
                        <td className="p-2">{map.get("HALF_YEARLY") ?? "—"}</td>
                        <td className="p-2">{map.get("TUTORIAL_3") ?? "—"}</td>
                        <td className="p-2">{map.get("TUTORIAL_4") ?? "—"}</td>
                        <td className="p-2">{map.get("YEARLY") ?? "—"}</td>
                        <td className="p-2 font-bold">
                          {sub.obtainedTotal}/{sub.maxTotal}
                        </td>
                        <td
                          className={`p-2 font-bold ${
                            sub.isPassing === false ? "text-red-600" : "text-slate-900"
                          }`}
                        >
                          {sub.letterGrade ?? "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
              <span className="rounded-xl bg-slate-100 px-3 py-1.5">
                Total: {preview.result.totalObtainedMarks}/{preview.result.totalMaxMarks}
              </span>
              <span className="rounded-xl bg-blue-50 px-3 py-1.5 text-blue-700">
                GPA: {preview.result.overallGpa ?? "—"}
              </span>
              <span
                className={`rounded-xl px-3 py-1.5 ${
                  preview.result.isIncomplete
                    ? "bg-amber-50 text-amber-800"
                    : preview.result.hasFailedSubject
                      ? "bg-red-50 text-red-700"
                      : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {preview.result.isIncomplete
                  ? `Incomplete (${preview.result.missingEntriesCount} missing)`
                  : preview.result.hasFailedSubject
                    ? "Fail"
                    : "Pass"}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(publishTarget)}
        title={publishTarget?.isRepublish ? "Republish Result?" : "Publish Result?"}
        description={
          publishTarget
            ? `Publish result snapshot for ${publishTarget.studentName}?${
                publishTarget.isRepublish
                  ? " The previous version will be kept as history."
                  : ""
              }`
            : undefined
        }
        confirmLabel={publishTarget?.isRepublish ? "Republish" : "Publish"}
        variant="primary"
        loading={busy}
        onCancel={() => setPublishTarget(null)}
        onConfirm={confirmPublish}
      />

      <ConfirmModal
        open={showMeritModal}
        title="Recalculate Class Merit?"
        description="Updates merit ranks (1, 2, 2, 4) for all published results in this class using total marks across all 6 exams."
        confirmLabel="Rank Merit"
        variant="warning"
        loading={busy}
        onCancel={() => setShowMeritModal(false)}
        onConfirm={confirmRankMerit}
      />
    </AppShell>
  );
}
