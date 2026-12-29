"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  Save,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/features/auth/auth-context";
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
  mark: { id: string; obtainedMarks: number | null; status: string } | null;
}

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";
type FilterMode = "all" | "missing" | "pass" | "fail";

function getGradeBadge(value: number, maxMarks: number): { label: string; style: string } {
  if (maxMarks <= 0) return { label: "—", style: "bg-slate-100 text-slate-500" };
  const pct = (value / maxMarks) * 100;
  if (pct >= 80) return { label: "A+", style: "bg-emerald-100 text-emerald-700" };
  if (pct >= 70) return { label: "A", style: "bg-green-100 text-green-700" };
  if (pct >= 60) return { label: "A-", style: "bg-blue-100 text-blue-700" };
  if (pct >= 50) return { label: "B", style: "bg-cyan-100 text-cyan-700" };
  if (pct >= 40) return { label: "C", style: "bg-amber-100 text-amber-800" };
  return { label: "F", style: "bg-red-100 text-red-700" };
}

export default function MarksPage() {
  const { isAdmin } = useAuth();
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [maxMarks, setMaxMarks] = useState(0);
  const [locked, setLocked] = useState(false);
  const [roster, setRoster] = useState<MarksRosterRow[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [showLockModal, setShowLockModal] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockReason, setUnlockReason] = useState("");
  const [overrideTarget, setOverrideTarget] = useState<{
    markId: string;
    studentName: string;
    currentValue: string;
  } | null>(null);
  const [overrideValue, setOverrideValue] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [locking, setLocking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedRef = useRef(false);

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
    hydratedRef.current = false;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    setError(null);
    setMessage(null);
    setSaveState("idle");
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
      hydratedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, [selectedId]);

  useEffect(() => {
    void loadMarks();
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [loadMarks]);

  const buildEntriesPayload = useCallback(
    (currentValues: Record<string, string>) =>
      roster.map((r) => {
        const raw = (currentValues[r.enrollmentId] ?? "").trim();
        return {
          enrollmentId: r.enrollmentId,
          obtainedMarks: raw === "" ? null : Number(raw),
        };
      }),
    [roster]
  );

  const hasInvalidValue = useMemo(() => {
    return roster.some((r) => {
      const raw = (values[r.enrollmentId] ?? "").trim();
      if (raw === "") return false;
      const num = Number(raw);
      return Number.isNaN(num) || num < 0 || num > maxMarks;
    });
  }, [roster, values, maxMarks]);

  const persistDraft = useCallback(
    async (silent = false) => {
      if (!selectedId || roster.length === 0 || locked || hasInvalidValue) return false;
      setSaveState("saving");
      if (!silent) setError(null);
      try {
        await apiRequest(`/assessments/${selectedId}/marks`, {
          method: "PUT",
          body: JSON.stringify({ entries: buildEntriesPayload(values) }),
        });
        setSaveState("saved");
        if (!silent) {
          setMessage("Draft saved!");
        }
        return true;
      } catch (err) {
        setSaveState("error");
        setError(err instanceof Error ? err.message : "Auto-save failed");
        return false;
      }
    },
    [selectedId, roster.length, locked, hasInvalidValue, buildEntriesPayload, values]
  );

  // Debounced auto-save whenever marks change
  const scheduleAutoSave = useCallback(() => {
    if (!hydratedRef.current || locked) return;
    setSaveState("dirty");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      void persistDraft(true);
    }, 900);
  }, [locked, persistDraft]);

  function handleValueChange(enrollmentId: string, raw: string) {
    setValues((prev) => ({ ...prev, [enrollmentId]: raw }));
    setMessage(null);
    scheduleAutoSave();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>, index: number) {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
      inputRefs.current[index + 1]?.select();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
      inputRefs.current[index - 1]?.select();
    }
  }

  // Live statistics
  const stats = useMemo(() => {
    const numeric: number[] = [];
    let missing = 0;
    let zero = 0;
    let pass = 0;
    let fail = 0;

    for (const row of roster) {
      const raw = (values[row.enrollmentId] ?? "").trim();
      if (raw === "") {
        missing += 1;
        continue;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > maxMarks) {
        missing += 1;
        continue;
      }
      numeric.push(num);
      if (num === 0) zero += 1;
      const pct = maxMarks > 0 ? (num / maxMarks) * 100 : 0;
      if (pct >= 40) pass += 1;
      else fail += 1;
    }

    const total = roster.length;
    const entered = numeric.length;
    const avg =
      entered > 0 ? Number((numeric.reduce((a, b) => a + b, 0) / entered).toFixed(1)) : null;
    const high = entered > 0 ? Math.max(...numeric) : null;
    const low = entered > 0 ? Math.min(...numeric) : null;
    const progressPct = total > 0 ? Math.round((entered / total) * 100) : 0;

    return { total, entered, missing, zero, pass, fail, avg, high, low, progressPct };
  }, [roster, values, maxMarks]);

  const filteredRoster = useMemo(() => {
    return roster.filter((row) => {
      const raw = (values[row.enrollmentId] ?? "").trim();
      if (filter === "missing") return raw === "";
      if (filter === "pass") {
        if (raw === "") return false;
        const num = Number(raw);
        return maxMarks > 0 && (num / maxMarks) * 100 >= 40;
      }
      if (filter === "fail") {
        if (raw === "") return false;
        const num = Number(raw);
        return maxMarks > 0 && (num / maxMarks) * 100 < 40;
      }
      return true;
    });
  }, [roster, values, filter, maxMarks]);

  async function confirmSubmitAndLock() {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    setLocking(true);
    setError(null);
    setMessage(null);
    try {
      // Atomic save + lock in ONE request so unsaved marks are NEVER lost
      await apiRequest(`/assessments/${selectedId}/marks/submit`, {
        method: "POST",
        body: JSON.stringify({
          entries: buildEntriesPayload(values),
          allowMissing: true,
        }),
      });
      setShowLockModal(false);
      setMessage("All marks saved & locked successfully!");
      await loadMarks();
    } catch (err) {
      setShowLockModal(false);
      setError(err instanceof Error ? err.message : "Could not lock");
    } finally {
      setLocking(false);
    }
  }

  async function confirmUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/assessments/${selectedId}/marks/unlock`, {
        method: "POST",
        body: JSON.stringify({ reason: unlockReason.trim() }),
      });
      setShowUnlockModal(false);
      setUnlockReason("");
      setMessage("Unlocked! You can edit marks again.");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock");
    }
  }

  async function confirmOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!overrideTarget) return;
    setError(null);
    setMessage(null);
    const raw = overrideValue.trim();
    try {
      await apiRequest(`/marks/${overrideTarget.markId}/override`, {
        method: "PATCH",
        body: JSON.stringify({
          obtainedMarks: raw === "" ? null : Number(raw),
          reason: overrideReason.trim(),
        }),
      });
      setMessage(`Updated ${overrideTarget.studentName}!`);
      setOverrideTarget(null);
      setOverrideReason("");
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Override failed");
    }
  }

  return (
    <AppShell title="Marks" icon={<FileSpreadsheet className="h-6 w-6 text-blue-600" />}>
      {/* Selector + Save Status Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-w-[240px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900"
        >
          {assessments.length === 0 ? (
            <option value="">No assigned exams</option>
          ) : (
            assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.subject.schoolClass.name} • {a.subject.name} • {a.exam.name} (/{a.maxMarks})
              </option>
            ))
          )}
        </select>

        {/* Live Auto-save Badge */}
        {!locked ? (
          <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                <span className="text-blue-700">Saving...</span>
              </>
            ) : saveState === "saved" ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">Saved</span>
              </>
            ) : saveState === "dirty" ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-amber-600" />
                <span className="text-amber-700">Saving soon...</span>
              </>
            ) : saveState === "error" ? (
              <>
                <CloudOff className="h-3.5 w-3.5 text-red-600" />
                <span className="text-red-700">Error</span>
              </>
            ) : (
              <>
                <Cloud className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-slate-500">Auto-save ON</span>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">
              <Lock className="h-3.5 w-3.5" />
              Locked
            </span>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setUnlockReason("");
                  setShowUnlockModal(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
              >
                <LockOpen className="h-3.5 w-3.5" />
                Unlock
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Feedback Messages */}
      {message ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      ) : null}
      {hasInvalidValue ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          Enter values between 0 and {maxMarks}
        </div>
      ) : null}

      {/* Live Stats Strip */}
      {roster.length > 0 ? (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-blue-600">
                {stats.entered}/{stats.total}
              </p>
              <p className="text-[11px] font-bold text-slate-500">Entered</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
              <p className={`text-xl font-bold ${stats.missing > 0 ? "text-amber-600" : "text-slate-400"}`}>
                {stats.missing}
              </p>
              <p className="text-[11px] font-bold text-slate-500">Missing</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-emerald-600">{stats.avg ?? "—"}</p>
              <p className="text-[11px] font-bold text-slate-500">Average</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
              <p className="text-xl font-bold text-slate-900">{stats.high ?? "—"}</p>
              <p className="text-[11px] font-bold text-slate-500">Highest</p>
            </div>
            <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm sm:col-span-1">
              <p className="text-xl font-bold text-slate-700">{stats.low ?? "—"}</p>
              <p className="text-[11px] font-bold text-slate-500">Lowest</p>
            </div>
          </div>

          {/* Progress Bar + Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-[180px] flex-1 items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${stats.progressPct}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-600">{stats.progressPct}%</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `All (${stats.total})` },
                  { id: "missing", label: `Missing (${stats.missing})` },
                  { id: "pass", label: `Pass (${stats.pass})` },
                  { id: "fail", label: `Fail (${stats.fail})` },
                ] as { id: FilterMode; label: string }[]
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    filter === pill.id
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Student Marks Rows */}
          <div className="space-y-2">
            {filteredRoster.map((row, idx) => {
              const raw = (values[row.enrollmentId] ?? "").trim();
              const num = raw === "" ? null : Number(raw);
              const invalid =
                num !== null && (Number.isNaN(num) || num < 0 || num > maxMarks);
              const grade =
                num !== null && !invalid ? getGradeBadge(num, maxMarks) : null;

              return (
                <div
                  key={row.enrollmentId}
                  className={`flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 shadow-sm transition ${
                    invalid ? "border-red-400 bg-red-50/30" : "border-slate-200"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                      {row.rollNumber ?? "-"}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900">
                        {row.fullName}
                      </p>
                      {grade ? (
                        <span
                          className={`mt-0.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${grade.style}`}
                        >
                          {grade.label}
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-block text-[11px] font-semibold text-slate-400">
                          Missing
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="number"
                      min={0}
                      max={maxMarks}
                      step="0.5"
                      inputMode="decimal"
                      disabled={locked}
                      placeholder="—"
                      value={values[row.enrollmentId] ?? ""}
                      onChange={(e) => handleValueChange(row.enrollmentId, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, idx)}
                      className={`h-12 w-24 rounded-xl border-2 text-center text-lg font-bold transition focus:outline-none disabled:bg-slate-100 disabled:text-slate-600 ${
                        invalid
                          ? "border-red-500 bg-red-50 text-red-700"
                          : num !== null
                            ? "border-blue-300 bg-blue-50/40 text-slate-900 focus:border-blue-600 focus:bg-white"
                            : "border-slate-200 bg-slate-50 text-slate-900 focus:border-blue-500 focus:bg-white"
                      }`}
                    />
                    <span className="w-9 text-sm font-bold text-slate-400">/{maxMarks}</span>

                    {locked && isAdmin && row.mark ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOverrideTarget({
                            markId: row.mark!.id,
                            studentName: row.fullName,
                            currentValue: raw,
                          });
                          setOverrideValue(raw);
                          setOverrideReason("");
                        }}
                        aria-label={`Edit ${row.fullName} mark`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sticky Bottom Action Bar */}
          {!locked ? (
            <div className="sticky bottom-4 mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
              <button
                type="button"
                disabled={hasInvalidValue || saveState === "saving"}
                onClick={() => void persistDraft(false)}
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-white py-3.5 text-base font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-5 w-5" />
                Save Now
              </button>
              <button
                type="button"
                disabled={hasInvalidValue || stats.entered === 0 || locking}
                onClick={() => setShowLockModal(true)}
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-md shadow-blue-200 hover:bg-blue-700 disabled:opacity-50"
              >
                <Lock className="h-5 w-5" />
                Save & Lock
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Confirm Lock Modal */}
      {showLockModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Save & Lock Marks?</h2>
                <p className="text-xs font-medium text-slate-500">
                  All typed marks will be saved automatically.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
                <p className="text-lg">{stats.entered}</p>
                Entered
              </div>
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-800">
                <p className="text-lg">{stats.missing}</p>
                Missing
              </div>
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                <p className="flex items-center justify-center gap-0.5 text-lg">
                  <TrendingUp className="h-4 w-4" />
                  {stats.avg ?? "—"}
                </p>
                Average
              </div>
            </div>

            {stats.missing > 0 ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {stats.missing} student(s) still have missing marks.
              </div>
            ) : null}

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowLockModal(false)}
                className="rounded-xl border border-slate-200 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={locking}
                onClick={confirmSubmitAndLock}
                className="rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {locking ? "Locking..." : "Confirm Lock"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Admin Unlock Modal */}
      {showUnlockModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={confirmUnlock}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Unlock Marks Sheet</h2>
            <p className="mt-1 text-xs text-slate-500">
              Reopens this assessment so marks can be edited again.
            </p>
            <input
              type="text"
              required
              minLength={5}
              placeholder="Reason (min 5 chars)"
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600"
              >
                Unlock
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Admin Single Mark Override Modal */}
      {overrideTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={confirmOverride}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Override Mark</h2>
            <p className="mt-1 text-sm font-semibold text-slate-600">
              {overrideTarget.studentName}
            </p>
            <input
              type="number"
              min={0}
              max={maxMarks}
              step="0.5"
              placeholder={`0–${maxMarks} (blank = missing)`}
              value={overrideValue}
              onChange={(e) => setOverrideValue(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-bold focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              required
              minLength={5}
              placeholder="Audit reason (min 5 chars)"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
              >
                Save Override
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
