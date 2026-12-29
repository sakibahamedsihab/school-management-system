"use client";

import { CheckCircle2, Plus, Search, Users } from "lucide-react";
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
      setError(err instanceof Error ? err.message : "Could not load");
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
      setMessage("Added!");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add");
    }
  }

  return (
    <AppShell title="Students" icon={<Users className="h-6 w-6 text-violet-600" />}>
      {message ? (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" />
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <input
          type="text"
          required
          placeholder="ID (e.g. S-2026-004)"
          value={studentCode}
          onChange={(e) => setStudentCode(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
        />
        <input
          type="text"
          required
          placeholder="Student name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-5 w-5 text-slate-400" />
        <input
          type="search"
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm shadow-sm sm:max-w-xs"
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {students.map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <Users className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-900">{s.fullName}</p>
              <p className="truncate text-xs text-slate-500">
                {s.studentCode}
                {s.enrollments[0] ? ` • ${s.enrollments[0].schoolClass.name}` : ""}
              </p>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
