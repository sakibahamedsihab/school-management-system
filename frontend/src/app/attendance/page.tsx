"use client";

import {
  BarChart3,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass } from "@/lib/types";

interface RosterRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  rollNumber: number | null;
  attendance: { id: string; status: "PRESENT" | "ABSENT" } | null;
}

interface SessionInfo {
  id: string;
  submittedAt: string;
  editDeadlineAt: string;
  canTeacherEdit: boolean;
}

interface SummaryResponse {
  totals: {
    present: number;
    absent: number;
    total: number;
    attendancePercentage: number | null;
  };
  byEnrollment: {
    enrollmentId: string;
    present: number;
    absent: number;
    total: number;
    attendancePercentage: number | null;
  }[];
}

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function shiftDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return "00:00";
  const totalSeconds = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function AttendancePage() {
  const { isAdmin } = useAuth();
  const today = useMemo(() => getTodayStr(), []);

  const [tab, setTab] = useState<"take" | "summary">("take");
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [setupLoaded, setSetupLoaded] = useState(false);
  const [academicYearId, setAcademicYearId] = useState("");
  const [schoolClassId, setSchoolClassId] = useState("");
  const [date, setDate] = useState(today);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [statuses, setStatuses] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<{
    attendanceId: string;
    studentName: string;
    nextStatus: "PRESENT" | "ABSENT";
  } | null>(null);
  const [overrideReason, setOverrideReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    apiRequest<
      ApiSuccess<{
        academicYears: AcademicYear[];
        classes: SchoolClass[];
      }>
    >("/attendance/my-classes")
      .then((res) => {
        setYears(res.data.academicYears);
        setClasses(res.data.classes);
        const activeYear =
          res.data.academicYears.find((y) => y.isActive) ?? res.data.academicYears[0];
        const firstClass =
          res.data.classes.find((c) => c.code === "CLASS_1") ?? res.data.classes[0];
        if (activeYear) setAcademicYearId(activeYear.id);
        if (firstClass) setSchoolClassId(firstClass.id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load"))
      .finally(() => setSetupLoaded(true));
  }, []);

  const loadRoster = useCallback(async () => {
    if (!schoolClassId || !academicYearId || !date) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<
        ApiSuccess<{ session: SessionInfo | null; roster: RosterRow[] }>
      >(
        `/attendance/roster?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}&date=${date}`
      );
      setRoster(res.data.roster);
      setSession(res.data.session);
      const next: Record<string, "PRESENT" | "ABSENT"> = {};
      for (const row of res.data.roster) {
        next[row.enrollmentId] = row.attendance?.status ?? "PRESENT";
      }
      setStatuses(next);
    } catch (err) {
      setRoster([]);
      setSession(null);
      setError(err instanceof Error ? err.message : "No access");
    } finally {
      setLoading(false);
    }
  }, [schoolClassId, academicYearId, date]);

  const loadSummary = useCallback(async () => {
    if (!schoolClassId || !academicYearId) return;
    setError(null);
    const monthPrefix = date.slice(0, 7);
    const startDate = `${monthPrefix}-01`;
    const endDate = today;
    try {
      const res = await apiRequest<ApiSuccess<SummaryResponse>>(
        `/attendance/reports/summary?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}&startDate=${startDate}&endDate=${endDate}`
      );
      setSummary(res.data);
    } catch (err) {
      setSummary(null);
      setError(err instanceof Error ? err.message : "Could not load summary");
    }
  }, [schoolClassId, academicYearId, date, today]);

  useEffect(() => {
    if (tab === "take") {
      void loadRoster();
    } else {
      void loadSummary();
    }
  }, [tab, loadRoster, loadSummary]);

  const msRemaining = session ? new Date(session.editDeadlineAt).getTime() - nowMs : 0;
  const isWindowOpen = session ? msRemaining > 0 : true;
  const isLockedForTeacher = Boolean(session) && !isWindowOpen && !isAdmin;
  const isFutureDate = date > today;

  async function handleToggle(row: RosterRow, nextStatus: "PRESENT" | "ABSENT") {
    if (isFutureDate) return;
    const current = statuses[row.enrollmentId] ?? "PRESENT";
    if (current === nextStatus && !session) return;

    // Not yet submitted: just update local state
    if (!session || !row.attendance) {
      setStatuses((prev) => ({ ...prev, [row.enrollmentId]: nextStatus }));
      return;
    }

    if (row.attendance.status === nextStatus) return;

    // Locked for teacher
    if (!isWindowOpen && !isAdmin) {
      setError("30-minute edit window expired. Contact Admin for corrections.");
      return;
    }

    // Admin override after window requires audit reason
    if (!isWindowOpen && isAdmin) {
      setOverrideTarget({
        attendanceId: row.attendance.id,
        studentName: row.fullName,
        nextStatus,
      });
      setOverrideReason("");
      return;
    }

    // Within 30-minute edit window: save immediately via PATCH
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/attendance/${row.attendance.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setStatuses((prev) => ({ ...prev, [row.enrollmentId]: nextStatus }));
      setRoster((prev) =>
        prev.map((item) =>
          item.enrollmentId === row.enrollmentId && item.attendance
            ? { ...item, attendance: { ...item.attendance, status: nextStatus } }
            : item
        )
      );
      setMessage(`Updated ${row.fullName} → ${nextStatus}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update");
    }
  }

  async function confirmAdminOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!overrideTarget) return;
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/attendance/${overrideTarget.attendanceId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: overrideTarget.nextStatus,
          reason: overrideReason.trim(),
        }),
      });
      setMessage(`Override saved for ${overrideTarget.studentName}`);
      setOverrideTarget(null);
      setOverrideReason("");
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Override failed");
    }
  }

  async function submitBatch() {
    if (isFutureDate || roster.length === 0) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/attendance", {
        method: "POST",
        body: JSON.stringify({
          schoolClassId,
          academicYearId,
          date,
          entries: roster.map((r) => ({
            enrollmentId: r.enrollmentId,
            status: statuses[r.enrollmentId] ?? "PRESENT",
          })),
        }),
      });
      setShowSubmitModal(false);
      setMessage("Saved! You have 30 min to edit.");
      await loadRoster();
    } catch (err) {
      setShowSubmitModal(false);
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  function markAll(status: "PRESENT" | "ABSENT") {
    if (session) return;
    const next: Record<string, "PRESENT" | "ABSENT"> = {};
    for (const row of roster) {
      next[row.enrollmentId] = status;
    }
    setStatuses(next);
  }

  const presentCount = roster.filter(
    (r) => (statuses[r.enrollmentId] ?? "PRESENT") === "PRESENT"
  ).length;
  const absentCount = roster.length - presentCount;

  const rosterNameByEnrollment = new Map(roster.map((r) => [r.enrollmentId, r]));

  return (
    <AppShell
      title="Attendance"
      icon={<CalendarCheck className="h-6 w-6 text-emerald-600" />}
    >
      {setupLoaded && classes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center shadow-sm">
          <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-50 text-amber-600">
            <Lock className="h-10 w-10" />
          </span>
          <h2 className="mt-5 text-xl font-bold text-slate-900">
            No Class Assigned
          </h2>
          <p className="mt-2 max-w-sm text-sm text-slate-500">
            You are not assigned as a class teacher for any class yet. Please contact the Admin to assign a class.
          </p>
        </div>
      ) : (
        <>
          {/* Top Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={schoolClassId}
            onChange={(e) => setSchoolClassId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800"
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
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-800"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setDate(shiftDate(date, -1))}
              aria-label="Previous day"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent px-1 text-sm font-bold text-slate-800 focus:outline-none"
            />
            <button
              type="button"
              disabled={date >= today}
              onClick={() => setDate(shiftDate(date, 1))}
              aria-label="Next day"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:shadow-sm disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {date !== today ? (
              <button
                type="button"
                onClick={() => setDate(today)}
                className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white"
              >
                Today
              </button>
            ) : null}
          </div>
        </div>

        {/* Take / Summary Toggle */}
        <div className="flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab("take")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-bold transition ${
              tab === "take" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500"
            }`}
          >
            <CalendarCheck className="h-4 w-4" />
            Take
          </button>
          <button
            type="button"
            onClick={() => setTab("summary")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-bold transition ${
              tab === "summary" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Summary
          </button>
        </div>
      </div>

      {/* Feedback */}
      {message ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          {error}
        </div>
      ) : null}
      {isFutureDate ? (
        <div className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">
          Cannot take attendance for a future date.
        </div>
      ) : null}

      {/* TAKE VIEW */}
      {tab === "take" ? (
        <>
          {loading ? (
            <div className="mt-8 text-center text-sm font-semibold text-slate-400">
              Loading roster...
            </div>
          ) : null}

          {!loading && roster.length === 0 && !error ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-slate-400">
              <CalendarCheck className="h-14 w-14" />
              <p className="mt-2 text-sm font-bold">No students enrolled</p>
            </div>
          ) : null}

          {!loading && roster.length > 0 ? (
            <div className="mt-4 space-y-3">
              {/* Live Stats + Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">
                    Present: {presentCount}
                  </span>
                  <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">
                    Absent: {absentCount}
                  </span>
                  {session ? (
                    isWindowOpen ? (
                      <span className="flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700">
                        <Clock className="h-3.5 w-3.5" />
                        Edit: {formatCountdown(msRemaining)}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-slate-200 px-3 py-1 text-xs text-slate-700">
                        <Lock className="h-3.5 w-3.5" />
                        {isAdmin ? "Locked (Admin override enabled)" : "Locked"}
                      </span>
                    )
                  ) : null}
                </div>

                {!session ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => markAll("PRESENT")}
                      className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      All P
                    </button>
                    <button
                      type="button"
                      onClick={() => markAll("ABSENT")}
                      className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      All A
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Roster Cards */}
              <div className="space-y-2">
                {roster.map((row) => {
                  const status = statuses[row.enrollmentId] ?? "PRESENT";
                  const isPresent = status === "PRESENT";
                  return (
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

                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          disabled={isLockedForTeacher || isFutureDate}
                          onClick={() => handleToggle(row, "PRESENT")}
                          aria-label={`Mark ${row.fullName} present`}
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition disabled:opacity-50 ${
                            isPresent
                              ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                              : "border-slate-200 bg-slate-50 text-slate-400 hover:border-emerald-300"
                          }`}
                        >
                          <Check className="h-6 w-6 stroke-[3]" />
                        </button>
                        <button
                          type="button"
                          disabled={isLockedForTeacher || isFutureDate}
                          onClick={() => handleToggle(row, "ABSENT")}
                          aria-label={`Mark ${row.fullName} absent`}
                          className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition disabled:opacity-50 ${
                            !isPresent
                              ? "border-red-600 bg-red-600 text-white shadow-sm"
                              : "border-slate-200 bg-slate-50 text-slate-400 hover:border-red-300"
                          }`}
                        >
                          <X className="h-6 w-6 stroke-[3]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!session ? (
                <button
                  type="button"
                  disabled={saving || isFutureDate}
                  onClick={() => setShowSubmitModal(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-lg font-bold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Send className="h-5 w-5" />
                  {saving ? "Saving..." : "Save Attendance"}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        /* SUMMARY VIEW */
        <div className="mt-4 space-y-4">
          {summary ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-emerald-600">{summary.totals.present}</p>
                  <p className="text-xs font-bold text-slate-500">Present</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-red-600">{summary.totals.absent}</p>
                  <p className="text-xs font-bold text-slate-500">Absent</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
                  <p className="text-2xl font-bold text-blue-600">
                    {summary.totals.attendancePercentage === null
                      ? "—"
                      : `${summary.totals.attendancePercentage}%`}
                  </p>
                  <p className="text-xs font-bold text-slate-500">Rate</p>
                </div>
              </div>

              <div className="space-y-2">
                {summary.byEnrollment.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-bold text-slate-400">
                    No attendance recorded this month
                  </div>
                ) : (
                  summary.byEnrollment.map((entry) => {
                    const student = rosterNameByEnrollment.get(entry.enrollmentId);
                    return (
                      <div
                        key={entry.enrollmentId}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                      >
                        <span className="font-bold text-slate-900">
                          {student?.fullName ?? entry.enrollmentId}
                        </span>
                        <div className="flex items-center gap-3 text-xs font-bold">
                          <span className="text-emerald-600">P: {entry.present}</span>
                          <span className="text-red-600">A: {entry.absent}</span>
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
                            {entry.attendancePercentage ?? 0}%
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Admin Override Reason Modal */}
      {overrideTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={confirmAdminOverride}
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl"
          >
            <h2 className="text-lg font-bold text-slate-900">Admin Override</h2>
            <p className="mt-1 text-sm text-slate-600">
              {overrideTarget.studentName} →{" "}
              <span className="font-bold">{overrideTarget.nextStatus}</span>
            </p>
            <input
              type="text"
              required
              minLength={5}
              placeholder="Reason (min 5 chars)"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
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

      <ConfirmModal
        open={showSubmitModal}
        title="Submit Attendance?"
        description={`Date: ${date} • Present: ${presentCount}, Absent: ${absentCount}. You can edit for 30 minutes after submitting.`}
        confirmLabel="Submit"
        variant="primary"
        loading={saving}
        onCancel={() => setShowSubmitModal(false)}
        onConfirm={submitBatch}
      />
        </>
      )}
    </AppShell>
  );
}
