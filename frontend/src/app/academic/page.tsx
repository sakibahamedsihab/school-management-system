"use client";

import { BookOpen, CheckCircle2, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass, Subject } from "@/lib/types";

export default function AcademicPage() {
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [yRes, cRes, sRes] = await Promise.all([
        apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years"),
        apiRequest<ApiSuccess<{ items: SchoolClass[] }>>("/classes"),
        apiRequest<ApiSuccess<{ items: Subject[] }>>("/subjects"),
      ]);
      setYears(yRes.data.items);
      setClasses(cRes.data.items);
      setSubjects(sRes.data.items);
      if (!selectedClassId && cRes.data.items.length > 0) {
        setSelectedClassId(cRes.data.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, [selectedClassId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiRequest("/subjects", {
        method: "POST",
        body: JSON.stringify({ schoolClassId: selectedClassId, name: subjectName }),
      });
      setSubjectName("");
      setMessage("Added!");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add");
    }
  }

  return (
    <AppShell title="Classes" icon={<BookOpen className="h-6 w-6 text-cyan-600" />}>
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

      <div className="flex flex-wrap gap-2">
        {years.map((y) => (
          <span
            key={y.id}
            className={`rounded-full px-4 py-1.5 text-sm font-bold ${
              y.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
            }`}
          >
            {y.name}
          </span>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {classes.map((cls) => (
          <div
            key={cls.id}
            className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <span className="text-base font-bold text-slate-900">{cls.name}</span>
            <span className="mt-1 rounded-full bg-cyan-50 px-2.5 py-0.5 text-xs font-bold text-cyan-700">
              {cls._count?.subjects ?? 0}
            </span>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleAddSubject}
        className="mt-6 flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <select
          value={selectedClassId}
          onChange={(e) => setSelectedClassId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          required
          placeholder="Subject name"
          value={subjectName}
          onChange={(e) => setSubjectName(e.target.value)}
          className="min-w-[180px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-700"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {subjects.map((sub) => (
          <span
            key={sub.id}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm"
          >
            <span className="text-cyan-600">{sub.schoolClass.name}</span> • {sub.name}
          </span>
        ))}
      </div>
    </AppShell>
  );
}
