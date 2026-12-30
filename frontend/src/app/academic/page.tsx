"use client";

import { BookOpen, CheckCircle2, Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass, Subject } from "@/lib/types";

interface ExamSetupItem {
  id: string;
  type: string;
  assessments: { subjectId: string }[];
}

type ExamSetupState = "loading" | "complete" | "incomplete" | "error";

export default function AcademicPage() {
  const { isAdmin } = useAuth();
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedYearId, setSelectedYearId] = useState("");
  const [newYear, setNewYear] = useState("");
  const [creatingYear, setCreatingYear] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [examSetupStates, setExamSetupStates] = useState<Record<string, ExamSetupState>>({});
  const [setupTarget, setSetupTarget] = useState<AcademicYear | null>(null);
  const [settingUpExams, setSettingUpExams] = useState(false);
  const [activateTarget, setActivateTarget] = useState<AcademicYear | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [activatingYear, setActivatingYear] = useState(false);
  const hasExactlyOneCurrentYear = years.filter((year) => year.isActive).length === 1;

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
      setSelectedYearId((current) =>
        yRes.data.items.some((year) => year.id === current)
          ? current
          : (yRes.data.items.find((year) => year.isActive) ?? yRes.data.items[0])?.id ?? ""
      );
      setExamSetupStates(Object.fromEntries(yRes.data.items.map((year) => [year.id, "loading"])));
      const activeSubjects = sRes.data.items.filter((subject) => subject.isActive);
      const examResults = await Promise.all(yRes.data.items.map(async (year) => {
        try {
          const response = await apiRequest<ApiSuccess<{ items: ExamSetupItem[] }>>(
            `/exams?academicYearId=${encodeURIComponent(year.id)}`
          );
          const exams = response.data.items;
          const complete = exams.length === 6 && activeSubjects.every((subject) =>
            exams.every((exam) => exam.assessments.some((assessment) => assessment.subjectId === subject.id))
          );
          return [year.id, complete ? "complete" : "incomplete"] as const;
        } catch {
          return [year.id, "error"] as const;
        }
      }));
      setExamSetupStates(Object.fromEntries(examResults));
      if (!selectedClassId && cRes.data.items.length > 0) {
        setSelectedClassId(cRes.data.items[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, [selectedClassId]);

  async function confirmExamSetup() {
    if (!setupTarget) return;
    setSettingUpExams(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/exams/initialize", {
        method: "POST",
        body: JSON.stringify({ academicYearId: setupTarget.id }),
      });
      setMessage(`Exam setup complete for ${setupTarget.name}.`);
      setSetupTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set up exams");
    } finally {
      setSettingUpExams(false);
    }
  }

  async function confirmCurrentYear() {
    if (!activateTarget || !adminPassword) return;
    setActivatingYear(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/academic-years/${encodeURIComponent(activateTarget.id)}/activate`, {
        method: "PATCH",
        body: JSON.stringify({ adminPassword }),
      });
      setMessage(`${activateTarget.name} এখন Current Academic Year।`);
      setActivateTarget(null);
      setAdminPassword("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Current Academic Year পরিবর্তন করা যায়নি।");
    } finally {
      setActivatingYear(false);
    }
  }

  async function handleCreateAcademicYear(e: React.FormEvent) {
    e.preventDefault();
    const year = Number(newYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setError("Academic Year অবশ্যই 2000 থেকে 2100-এর মধ্যে হতে হবে।");
      return;
    }

    setCreatingYear(true);
    setError(null);
    setMessage(null);
    try {
      const response = await apiRequest<ApiSuccess<AcademicYear>>("/academic-years", {
        method: "POST",
        body: JSON.stringify({ year, isActive: false }),
      });
      setSelectedYearId(response.data.id);
      setNewYear("");
      setMessage(`Academic Year ${year} তৈরি হয়েছে।`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Academic Year তৈরি করা যায়নি");
    } finally {
      setCreatingYear(false);
    }
  }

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

      <div className="flex flex-col gap-2">
        {years.map((y) => (
          <div
            key={y.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
          >
            <button
              type="button"
              onClick={() => setSelectedYearId(y.id)}
              aria-pressed={selectedYearId === y.id}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${y.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"} ${selectedYearId === y.id ? "ring-2 ring-cyan-500 ring-offset-2" : ""}`}
            >
              {y.name}{y.isActive ? " • Current" : ""}
            </button>
            <div className="flex flex-wrap items-center gap-3">
            {isAdmin && !hasExactlyOneCurrentYear ? (
              <button type="button" onClick={() => { setActivateTarget(y); setAdminPassword(""); }} className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">Set as Sole Current Year</button>
            ) : y.isActive ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">Current Academic Year</span>
            ) : isAdmin ? (
              <button type="button" onClick={() => { setActivateTarget(y); setAdminPassword(""); }} className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100">Make Current Year</button>
            ) : null}
            {examSetupStates[y.id] === "complete" ? (
              <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Exam Setup Complete
              </span>
            ) : examSetupStates[y.id] === "loading" ? (
              <span className="text-sm font-semibold text-slate-500">Checking exam setup...</span>
            ) : examSetupStates[y.id] === "incomplete" ? (
              <button
                type="button"
                onClick={() => setSetupTarget(y)}
                className="rounded-xl bg-cyan-600 px-4 py-2 text-sm font-bold text-white hover:bg-cyan-700"
              >
                Setup Exams
              </button>
            ) : (
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-500">
                Exam Setup status unavailable
                <button type="button" onClick={() => void loadData()} className="font-bold text-cyan-700 underline">
                  Retry
                </button>
              </span>
            )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="academic-year-select" className="text-sm font-bold text-slate-700">Selected Academic Year</label>
        <select
          id="academic-year-select"
          value={selectedYearId}
          onChange={(event) => setSelectedYearId(event.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold"
          disabled={years.length === 0}
        >
          {years.length === 0 ? <option value="">No Academic Year</option> : null}
          {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
        </select>
        <form onSubmit={handleCreateAcademicYear} className="flex flex-1 flex-wrap gap-2 sm:justify-end">
          <input
            aria-label="New Academic Year"
            type="number"
            min={2000}
            max={2100}
            step={1}
            required
            placeholder="e.g. 2027"
            value={newYear}
            onChange={(event) => setNewYear(event.target.value)}
            className="min-w-[140px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={creatingYear}
            className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-cyan-700 disabled:opacity-60"
          >
            {creatingYear ? "Creating..." : "Add Academic Year"}
          </button>
        </form>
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
      <ConfirmModal
        open={Boolean(setupTarget)}
        title="Set up exams?"
        description={setupTarget ? `Create the six standard exams and any missing assessments for ${setupTarget.name}. Existing marks and assessment records will be preserved.` : undefined}
        confirmLabel="Setup Exams"
        loading={settingUpExams}
        onConfirm={confirmExamSetup}
        onCancel={() => setSetupTarget(null)}
      />
      <ConfirmModal
        open={Boolean(activateTarget)}
        title="Current Academic Year পরিবর্তন করবেন?"
        description={activateTarget ? `${activateTarget.name} সক্রিয় হবে এবং আগের Current Year নিষ্ক্রিয় হবে। Student admission এই বছর ব্যবহার করবে।` : undefined}
        confirmLabel="Verify Password & Activate"
        loading={activatingYear}
        confirmDisabled={!adminPassword.trim()}
        onConfirm={confirmCurrentYear}
        onCancel={() => { setActivateTarget(null); setAdminPassword(""); }}
      >
        <label htmlFor="current-year-admin-password" className="mb-1 block text-xs font-bold text-slate-600">Admin-এর বর্তমান password</label>
        <input id="current-year-admin-password" type="password" autoComplete="current-password" value={adminPassword} onChange={(event) => setAdminPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm" />
      </ConfirmModal>
    </AppShell>
  );
}
