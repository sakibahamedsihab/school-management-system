"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { apiRequest } from "@/lib/api";
import type { ApiSuccess, StudentItem } from "@/lib/types";

export default function StudentsPage() {
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [search, setSearch] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await apiRequest<ApiSuccess<{ items: StudentItem[] }>>(`/students${qs}`);
      setStudents(res.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load students");
    }
  }, [search]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiRequest("/students", {
        method: "POST",
        body: JSON.stringify({ studentCode, fullName }),
      });
      setStudentCode("");
      setFullName("");
      setMessage("Student profile created.");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create student");
    }
  }

  return (
    <AppShell
      title="Students"
      description="Register student profiles and view enrollment history across academic years."
    >
      {message ? (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Add Student</h2>
        <form onSubmit={handleCreate} className="mt-3 flex flex-wrap gap-3">
          <input
            type="text"
            required
            placeholder="Student Code (e.g. S-2026-001)"
            value={studentCode}
            onChange={(e) => setStudentCode(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Add Student
          </button>
        </form>
      </section>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Student Directory</h2>
          <input
            type="search"
            placeholder="Search name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Code</th>
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 font-medium">Enrollments</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-4 text-slate-500">
                    No students found.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4 font-mono text-xs text-slate-700">{s.studentCode}</td>
                    <td className="py-2 pr-4 font-medium text-slate-900">{s.fullName}</td>
                    <td className="py-2 text-slate-600">
                      {s.enrollments.length === 0
                        ? "Not enrolled"
                        : s.enrollments
                            .map((e) => `${e.schoolClass.name} (${e.academicYear.name})`)
                            .join(", ")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
