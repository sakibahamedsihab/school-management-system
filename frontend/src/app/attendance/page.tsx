"use client";

import { CalendarCheck, Check, CheckCircle2, Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass } from "@/lib/types";

interface RosterRow {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  rollNumber: number | null;
  attendance: { id: string; status: "PRESENT" | "ABSENT" } | null;
}

export default function AttendancePage() {
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [academicYearId, setAcademicYearId] = useState("");
  const [schoolClassId, setSchoolClassId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [statuses, setStatuses] = useState<Record<string, "PRESENT" | "ABSENT">>({});
  const [submitted, setSubmitted] = useState(false);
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

  const loadRoster = useCallback(async () => {
    if (!schoolClassId || !academicYearId || !date) return;
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<
        ApiSuccess<{ session: { id: string } | null; roster: RosterRow[] }>
      >(
        `/attendance/roster?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}&date=${date}`
      );
      setRoster(res.data.roster);
      setSubmitted(Boolean(res.data.session));
      const next: Record<string, "PRESENT" | "ABSENT"> = {};
      for (const row of res.data.roster) {
        next[row.enrollmentId] = row.attendance?.status ?? "PRESENT";
      }
      setStatuses(next);
    } catch (err) {
      setRoster([]);
      setSubmitted(false);
      setError(err instanceof Error ? err.message : "No access");
    }
  }, [schoolClassId, academicYearId, date]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  async function submitBatch() {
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
      setMessage("Saved!");
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  }

  const presentCount = roster.filter((r) => (statuses[r.enrollmentId] ?? "PRESENT") === "PRESENT").length;
  const absentCount = roster.length - presentCount;

  return (
    <AppShell
      title="Attendance"
      icon={<CalendarCheck className="h-6 w-6 text-emerald-600" />}
    >
      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800"
        />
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

      {roster.length === 0 && !error ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-slate-400">
          <CalendarCheck className="h-14 w-14" />
          <p className="mt-2 text-sm font-semibold">No students</p>
        </div>
      ) : null}

      {roster.length > 0 ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm font-bold">
            <div className="flex gap-3">
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">
                P: {presentCount}
              </span>
              <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">
                A: {absentCount}
              </span>
            </div>
            {submitted ? (
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700">
                Submitted
              </span>
            ) : null}
          </div>

          <div className="space-y-2">
            {roster.map((row) => {
              const status = statuses[row.enrollmentId] ?? "PRESENT";
              const isPresent = status === "PRESENT";
              return (
                <div
                  key={row.enrollmentId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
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
                      onClick={() =>
                        setStatuses((prev) => ({ ...prev, [row.enrollmentId]: "PRESENT" }))
                      }
                      aria-label={`Mark ${row.fullName} present`}
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition ${
                        isPresent
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-400 hover:border-emerald-300"
                      }`}
                    >
                      <Check className="h-6 w-6 stroke-[3]" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStatuses((prev) => ({ ...prev, [row.enrollmentId]: "ABSENT" }))
                      }
                      aria-label={`Mark ${row.fullName} absent`}
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition ${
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

          {!submitted ? (
            <button
              type="button"
              onClick={submitBatch}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-4 text-lg font-bold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-700"
            >
              <Send className="h-5 w-5" />
              Save Attendance
            </button>
          ) : null}
        </div>
      ) : null}
    </AppShell>
  );
}
