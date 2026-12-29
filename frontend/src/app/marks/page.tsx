"use client";

import { useEffect, useState } from "react";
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
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load assessments"));
  }, []);

  async function loadMarks() {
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
      setError(err instanceof Error ? err.message : "Failed to load marks roster");
    }
  }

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
      setMessage("Draft marks saved. Blank cells stay missing (distinct from 0).");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save marks");
    }
  }

  async function submitAndLock() {
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/assessments/${selectedId}/marks/submit`, { method: "POST" });
      setMessage("Marks submitted and locked.");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit marks");
    }
  }

  return (
    <AppShell
      title="Whole-Class Marks Entry"
      description="Enter marks for assigned assessments. Leave blank for missing marks; enter 0 for a genuine zero."
    >
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-w-[260px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {assessments.length === 0 ? (
            <option value="">No assigned assessments</option>
          ) : (
            assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.subject.schoolClass.name} • {a.subject.name} • {a.exam.name} (/{a.maxMarks})
              </option>
            ))
          )}
        </select>
        <button
          type="button"
          onClick={loadMarks}
          disabled={!selectedId}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Load Roster
        </button>
      </div>

      {message ? (
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {roster.length > 0 ? (
        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="text-slate-600">Maximum marks per student: {maxMarks}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                locked ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700"
              }`}
            >
              {locked ? "Locked" : "Draft"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Roll</th>
                  <th className="py-2 pr-4 font-medium">Student</th>
                  <th className="py-2 font-medium">Obtained Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((row) => (
                  <tr key={row.enrollmentId}>
                    <td className="py-2 pr-4 text-slate-600">{row.rollNumber ?? "—"}</td>
                    <td className="py-2 pr-4 font-medium text-slate-900">{row.fullName}</td>
                    <td className="py-2">
                      <input
                        type="number"
                        min={0}
                        max={maxMarks}
                        step="0.5"
                        disabled={locked}
                        placeholder="Missing"
                        value={values[row.enrollmentId] ?? ""}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [row.enrollmentId]: e.target.value }))
                        }
                        className="w-28 rounded-md border border-slate-300 px-2 py-1 text-sm disabled:bg-slate-100"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={locked}
              onClick={saveDraft}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Save Draft
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={submitAndLock}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Submit & Lock
            </button>
          </div>
        </section>
      ) : null}
    </AppShell>
  );
}
