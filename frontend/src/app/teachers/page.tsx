"use client";

import { CheckCircle2, Plus, UserCheck, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ConfirmModal } from "@/components/confirm-modal";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess, SchoolClass, TeacherItem } from "@/lib/types";

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);

  // Create form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedYearId, setSelectedYearId] = useState("");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);

  // Assign-class modal state
  const [assignTeacher, setAssignTeacher] = useState<TeacherItem | null>(null);
  const [assignYearId, setAssignYearId] = useState("");
  const [assignClassIds, setAssignClassIds] = useState<string[]>([]);
  const [savingAssign, setSavingAssign] = useState(false);

  // Confirm remove assignment modal state
  const [removeTarget, setRemoveTarget] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [removing, setRemoving] = useState(false);

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [tRes, yRes, cRes] = await Promise.all([
        apiRequest<ApiSuccess<{ items: TeacherItem[] }>>("/teachers"),
        apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years"),
        apiRequest<ApiSuccess<{ items: SchoolClass[] }>>("/classes"),
      ]);
      setTeachers(tRes.data.items);
      setYears(yRes.data.items);
      setClasses(cRes.data.items);

      const activeYear = yRes.data.items.find((y) => y.isActive) ?? yRes.data.items[0];
      if (activeYear) {
        setSelectedYearId((prev) => prev || activeYear.id);
        setAssignYearId((prev) => prev || activeYear.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function toggleCreateClass(classId: string) {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  }

  function toggleAssignClass(classId: string) {
    setAssignClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await apiRequest("/teachers", {
        method: "POST",
        body: JSON.stringify({
          fullName,
          email,
          password,
          academicYearId: selectedYearId || undefined,
          classTeacherClassIds: selectedClassIds.length > 0 ? selectedClassIds : undefined,
        }),
      });
      setFullName("");
      setEmail("");
      setPassword("");
      setSelectedClassIds([]);
      setMessage("Teacher added!");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add");
    }
  }

  function openAssignModal(teacher: TeacherItem) {
    setAssignTeacher(teacher);
    const activeYear = years.find((y) => y.isActive) ?? years[0];
    const yearId = assignYearId || activeYear?.id || "";
    setAssignYearId(yearId);
    const existing = (teacher.classTeacherAssignments ?? [])
      .filter((a) => a.academicYear.id === yearId)
      .map((a) => a.schoolClass.id);
    setAssignClassIds(existing);
  }

  async function handleSaveAssignments(e: React.FormEvent) {
    e.preventDefault();
    if (!assignTeacher || !assignYearId) return;
    setSavingAssign(true);
    setMessage(null);
    setError(null);
    try {
      const existingAssignments = (assignTeacher.classTeacherAssignments ?? []).filter(
        (a) => a.academicYear.id === assignYearId
      );
      const existingIds = new Set(existingAssignments.map((a) => a.schoolClass.id));
      const targetIds = new Set(assignClassIds);

      const ops: Promise<unknown>[] = [];

      // Activate newly selected classes
      for (const classId of targetIds) {
        if (!existingIds.has(classId)) {
          ops.push(
            apiRequest("/assignments/class-teachers", {
              method: "POST",
              body: JSON.stringify({
                teacherId: assignTeacher.id,
                schoolClassId: classId,
                academicYearId: assignYearId,
                isActive: true,
              }),
            })
          );
        }
      }

      // Deactivate removed classes
      for (const existing of existingAssignments) {
        if (!targetIds.has(existing.schoolClass.id)) {
          ops.push(
            apiRequest(`/assignments/class-teachers/${existing.id}`, {
              method: "PATCH",
              body: JSON.stringify({ isActive: false }),
            })
          );
        }
      }

      await Promise.all(ops);
      setMessage(`Updated classes for ${assignTeacher.fullName}!`);
      setAssignTeacher(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update assignments");
    } finally {
      setSavingAssign(false);
    }
  }

  async function confirmRemoveAssignment() {
    if (!removeTarget) return;
    setRemoving(true);
    setMessage(null);
    setError(null);
    try {
      await apiRequest(`/assignments/class-teachers/${removeTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: false }),
      });
      setMessage(`Removed ${removeTarget.label}`);
      setRemoveTarget(null);
      await loadData();
    } catch (err) {
      setRemoveTarget(null);
      setError(err instanceof Error ? err.message : "Could not remove");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <AppShell title="Teachers" icon={<UserCheck className="h-6 w-6 text-rose-600" />}>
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

      {/* Create Teacher Form with Optional Multi-Class Assignment */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
          >
            <Plus className="h-4 w-4" />
            Add Teacher
          </button>
        </div>

        {/* Optional Class Teacher Selection */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-bold text-slate-500">Class Teacher (optional):</span>
          <select
            value={selectedYearId}
            onChange={(e) => setSelectedYearId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700"
          >
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
          {classes.map((cls) => {
            const active = selectedClassIds.includes(cls.id);
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => toggleCreateClass(cls.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "bg-rose-600 text-white shadow-sm"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                }`}
              >
                {cls.name}
              </button>
            );
          })}
        </div>
      </form>

      {/* Teacher Cards */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {teachers.map((t) => {
          const assignments = t.classTeacherAssignments ?? [];
          return (
            <div
              key={t.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <UserCheck className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{t.fullName}</p>
                  <p className="truncate text-xs text-slate-500">{t.user.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                {assignments.length === 0 ? (
                  <span className="text-xs font-medium text-slate-400">No class assigned</span>
                ) : (
                  assignments.map((a) => (
                    <span
                      key={a.id}
                      className="flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700"
                    >
                      {a.schoolClass.name} ({a.academicYear.name})
                      <button
                        type="button"
                        onClick={() =>
                          setRemoveTarget({
                            id: a.id,
                            label: `${a.schoolClass.name} (${a.academicYear.name}) from ${t.fullName}`,
                          })
                        }
                        aria-label={`Remove ${a.schoolClass.name}`}
                        className="rounded-full p-0.5 hover:bg-rose-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}

                <button
                  type="button"
                  onClick={() => openAssignModal(t)}
                  className="ml-auto flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Assign
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Assign Multiple Classes Modal */}
      {assignTeacher ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSaveAssignments}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Assign Classes — {assignTeacher.fullName}
              </h2>
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <label className="text-xs font-bold text-slate-500">Academic Year</label>
              <select
                value={assignYearId}
                onChange={(e) => {
                  const nextYearId = e.target.value;
                  setAssignYearId(nextYearId);
                  const existing = (assignTeacher.classTeacherAssignments ?? [])
                    .filter((a) => a.academicYear.id === nextYearId)
                    .map((a) => a.schoolClass.id);
                  setAssignClassIds(existing);
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <p className="text-xs font-bold text-slate-500">
                Select one or more classes:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {classes.map((cls) => {
                  const active = assignClassIds.includes(cls.id);
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => toggleAssignClass(cls.id)}
                      className={`rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                        active
                          ? "bg-rose-600 text-white shadow-sm"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-rose-50"
                      }`}
                    >
                      {cls.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAssign}
                className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {savingAssign ? "Saving..." : "Save Classes"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(removeTarget)}
        title="Remove Class Teacher?"
        description={
          removeTarget
            ? `Are you sure you want to remove ${removeTarget.label}?`
            : undefined
        }
        confirmLabel="Remove"
        variant="danger"
        loading={removing}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={confirmRemoveAssignment}
      />
    </AppShell>
  );
}
