"use client";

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
      setError(err instanceof Error ? err.message : "Failed to load academic data");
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
      setMessage("Subject added.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add subject");
    }
  }

  return (
    <AppShell
      title="Academic Setup"
      description="Manage January–December academic years, classes (no sections), and configurable subjects."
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

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Academic Years</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {years.map((y) => (
              <li key={y.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-slate-900">{y.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    y.isActive ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {y.isActive ? "Active" : "Inactive"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">School Classes</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {classes.map((cls) => (
              <span
                key={cls.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {cls.name} ({cls._count?.subjects ?? 0} subjects)
              </span>
            ))}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Subjects by Class</h2>
        <form onSubmit={handleAddSubject} className="mt-3 flex flex-wrap gap-3">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            placeholder="New subject name (e.g. Mathematics)"
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Add Subject
          </button>
        </form>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Class</th>
                <th className="py-2 font-medium">Subject</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subjects.length === 0 ? (
                <tr>
                  <td colSpan={2} className="py-4 text-slate-500">
                    No subjects configured yet.
                  </td>
                </tr>
              ) : (
                subjects.map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-2 pr-4 font-medium text-slate-900">
                      {sub.schoolClass.name}
                    </td>
                    <td className="py-2 text-slate-700">{sub.name}</td>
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
