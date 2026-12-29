"use client";

import { useEffect, useState } from "react";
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
        if (activeYear) setAcademicYearId(activeYear.id);
        if (cRes.data.items[0]) setSchoolClassId(cRes.data.items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load setup"));
  }, []);

  async function loadRoster() {
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<ApiSuccess<{ roster: RosterRow[] }>>(
        `/attendance/roster?schoolClassId=${schoolClassId}&academicYearId=${academicYearId}&date=${date}`
      );
      setRoster(res.data.roster);
      const next: Record<string, "PRESENT" | "ABSENT"> = {};
      for (const row of res.data.roster) {
        next[row.enrollmentId] = row.attendance?.status ?? "PRESENT";
      }
      setStatuses(next);
    } catch (err) {
      setRoster([]);
      setError(err instanceof Error ? err.message : "Failed to load roster");
    }
  }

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
      setMessage("Attendance submitted. Class teacher edit window is 30 minutes.");
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit attendance");
    }
  }

  return (
    <AppShell
      title="Daily Attendance"
      description="Take once-daily class attendance (Present/Absent) with backend-enforced 30-minute edit window."
    >
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <select
          value={academicYearId}
          onChange={(e) => setAcademicYearId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name}
            </option>
          ))}
        </select>
        <select
          value={schoolClassId}
          onChange={(e) => setSchoolClassId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={loadRoster}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-medium">Roll</th>
                  <th className="py-2 pr-4 font-medium">Student</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roster.map((row) => (
                  <tr key={row.enrollmentId}>
                    <td className="py-2 pr-4 text-slate-600">{row.rollNumber ?? "—"}</td>
                    <td className="py-2 pr-4 font-medium text-slate-900">{row.fullName}</td>
                    <td className="py-2">
                      <select
                        value={statuses[row.enrollmentId] ?? "PRESENT"}
                        onChange={(e) =>
                          setStatuses((prev) => ({
                            ...prev,
                            [row.enrollmentId]: e.target.value as "PRESENT" | "ABSENT",
                          }))
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                      >
                        <option value="PRESENT">Present</option>
                        <option value="ABSENT">Absent</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={submitBatch}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Submit Attendance
          </button>
        </section>
      ) : null}
    </AppShell>
  );
}
