"use client";

import { CheckCircle2, FileSpreadsheet, Lock, Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { apiRequest } from "@/lib/api";
import type { ApiSuccess } from "@/lib/types";

interface AssessmentItem {
  id: string;
  maxMarks: number;
  status: string;
  exam: { name: string };
  subject: { name: string; schoolClass: { name: string } };
}

interface MarksRosterRow {
  enrollmentId: string;
  fullName: string;
  rollNumber: number | null;
  mark: { obtainedMarks: number | null; status: string } | null;
}

export default function MarksPage() {
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [maxMarks, setMaxMarks] = useState(0);
  const [locked, setLocked] = useState(false);
  const [roster, setRoster] = useState<MarksRosterRow[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ApiSuccess<{ items: AssessmentItem[] }>>("/assessments")
      .then((res) => {
        setAssessments(res.data.items);
        if (res.data.items[0]) setSelectedId(res.data.items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  const loadMarks = useCallback(async () => {
    if (!selectedId) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<
        ApiSuccess<{
          assessment: { maxMarks: number; status: string };
          roster: MarksRosterRow[];
        }>
      >(`/assessments/${selectedId}/marks`);
      setMaxMarks(res.data.assessment.maxMarks);
      setLocked(res.data.assessment.status !== "DRAFT");
      setRoster(res.data.roster);
      const next: Record<string, string> = {};
      for (const row of res.data.roster) {
        next[row.enrollmentId] =
          row.mark?.obtainedMarks === null || row.mark?.obtainedMarks === undefined
            ? ""
            : String(row.mark.obtainedMarks);
      }
      setValues(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, [selectedId]);

  useEffect(() => {
    void loadMarks();
  }, [loadMarks]);

  async function saveDraft() {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/assessments/${selectedId}/marks`, {
        method: "PUT",
        body: JSON.stringify({
          entries: roster.map((r) => {
            const raw = (values[r.enrollmentId] ?? "").trim();
            return {
              enrollmentId: r.enrollmentId,
              obtainedMarks: raw === "" ? null : Number(raw),
            };
          }),
        }),
      });
      setMessage("Saved!");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  async function submitAndLock() {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/assessments/${selectedId}/marks/submit`, { method: "POST" });
      setMessage("Locked!");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not lock");
    }
  }

  return (
    <AppShell title="Marks" icon={<FileSpreadsheet className="h-6 w-6 text-blue-600" />}>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-w-[240px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900"
        >
          {assessments.length === 0 ? (
            <option value="">No exams</option>
          ) : (
            assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.subject.schoolClass.name} • {a.subject.name} • {a.exam.name} (/{a.maxMarks})
              </option>
            ))
          )}
        </select>
        {locked ? (
          <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">
            <Lock className="h-4 w-4" />
            Locked
          </span>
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

      {roster.length > 0 ? (
        <div className="mt-4 space-y-2">
          {roster.map((row) => (
            <div
              key={row.enrollmentId}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                  {row.rollNumber ?? "-"}
                </span>
                <span className="truncate text-base font-semibold text-slate-900">
                  {row.fullName}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={maxMarks}
                  step="0.5"
                  disabled={locked}
                  placeholder="—"
                  value={values[row.enrollmentId] ?? ""}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [row.enrollmentId]: e.target.value }))
                  }
                  className="h-12 w-24 rounded-xl border-2 border-slate-200 bg-slate-50 text-center text-lg font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none disabled:bg-slate-100"
                />
                <span className="text-sm font-bold text-slate-400">/{maxMarks}</span>
              </div>
            </div>
          ))}

          {!locked ? (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={saveDraft}
                className="flex items-center justify-center gap-2 rounded-2xl border-2 border-slate-300 bg-white py-4 text-base font-bold text-slate-800 hover:bg-slate-50"
              >
                <Save className="h-5 w-5" />
                Save
              </button>
              <button
                type="button"
                onClick={submitAndLock}
                className="flex items-center justify-center gap-2 rounded-2xl bg-blue-600 py-4 text-base font-bold text-white shadow-md shadow-blue-200 hover:bg-blue-700"
              >
                <Lock className="h-5 w-5" />
                Lock
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </AppShell>
  );
}
