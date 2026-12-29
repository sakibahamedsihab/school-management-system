"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ListFilter,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";
import type {
  AcademicYear,
  ApiSuccess,
  PaginationMeta,
  SchoolClass,
  StudentItem,
} from "@/lib/types";

type TabMode = "all" | "class-wise";

const PAGE_SIZE = 20;

const EMPTY_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: PAGE_SIZE,
  total: 0,
  totalPages: 1,
};

export default function StudentsPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<TabMode>("all");

  // Setup data (loaded once)
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [activeYearId, setActiveYearId] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);

  // Add Student form state
  const [studentCode, setStudentCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [formClassId, setFormClassId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // All Students tab state
  const [allStudents, setAllStudents] = useState<StudentItem[]>([]);
  const [allPagination, setAllPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [search, setSearch] = useState("");
  const [allPage, setAllPage] = useState(1);
  const [loadingAll, setLoadingAll] = useState(false);

  // Class-wise Students tab state
  const [filterClassId, setFilterClassId] = useState("");
  const [filterYearId, setFilterYearId] = useState("");
  const [classStudents, setClassStudents] = useState<StudentItem[]>([]);
  const [classPagination, setClassPagination] = useState<PaginationMeta>(EMPTY_PAGINATION);
  const [classPage, setClassPage] = useState(1);
  const [loadingClass, setLoadingClass] = useState(false);

  // Edit modal state
  const [editTarget, setEditTarget] = useState<StudentItem | null>(null);
  const [editStudentCode, setEditStudentCode] = useState("");
  const [editFullName, setEditFullName] = useState("");
  const [editDateOfBirth, setEditDateOfBirth] = useState("");
  const [editGender, setEditGender] = useState("");
  const [editGuardianName, setEditGuardianName] = useState("");
  const [editGuardianPhone, setEditGuardianPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editAdmissionDate, setEditAdmissionDate] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<StudentItem | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Feedback
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load classes and academic years once on mount
  useEffect(() => {
    Promise.all([
      apiRequest<ApiSuccess<{ items: SchoolClass[] }>>("/classes"),
      apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years"),
    ])
      .then(([cRes, yRes]) => {
        setClasses(cRes.data.items);
        setYears(yRes.data.items);
        const activeYear = yRes.data.items.find((y) => y.isActive) ?? yRes.data.items[0];
        if (activeYear) {
          setActiveYearId(activeYear.id);
          setFilterYearId(activeYear.id);
        }
      })
      .catch((err) => {
        setSetupError(err instanceof Error ? err.message : "Could not load classes");
      });
  }, []);

  const loadAllStudents = useCallback(async () => {
    setLoadingAll(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set("page", String(allPage));
      qs.set("pageSize", String(PAGE_SIZE));
      if (search.trim()) {
        qs.set("search", search.trim());
      }
      const res = await apiRequest<
        ApiSuccess<{ items: StudentItem[]; pagination: PaginationMeta }>
      >(`/students?${qs.toString()}`);
      setAllStudents(res.data.items);
      setAllPagination(res.data.pagination);
    } catch (err) {
      setAllStudents([]);
      setError(err instanceof Error ? err.message : "Could not load students");
    } finally {
      setLoadingAll(false);
    }
  }, [allPage, search]);

  const loadClassStudents = useCallback(async () => {
    if (!filterClassId) {
      setClassStudents([]);
      setClassPagination(EMPTY_PAGINATION);
      return;
    }
    setLoadingClass(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set("schoolClassId", filterClassId);
      qs.set("page", String(classPage));
      qs.set("pageSize", String(PAGE_SIZE));
      if (filterYearId) {
        qs.set("academicYearId", filterYearId);
      }
      const res = await apiRequest<
        ApiSuccess<{ items: StudentItem[]; pagination: PaginationMeta }>
      >(`/students?${qs.toString()}`);
      setClassStudents(res.data.items);
      setClassPagination(res.data.pagination);
    } catch (err) {
      setClassStudents([]);
      setError(err instanceof Error ? err.message : "Could not load class students");
    } finally {
      setLoadingClass(false);
    }
  }, [filterClassId, filterYearId, classPage]);

  // Fetch only for the active tab to avoid unnecessary API calls
  useEffect(() => {
    if (tab === "all") {
      void loadAllStudents();
    }
  }, [tab, loadAllStudents]);

  useEffect(() => {
    if (tab === "class-wise" && filterClassId) {
      void loadClassStudents();
    }
  }, [tab, filterClassId, loadClassStudents]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    const trimmedCode = studentCode.trim();
    const trimmedName = fullName.trim();

    if (!trimmedCode) {
      setError("Student ID is required.");
      return;
    }
    if (trimmedName.length < 2) {
      setError("Student Name must be at least 2 characters.");
      return;
    }
    if (!formClassId) {
      setError("Please select a Class before adding the student.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/students", {
        method: "POST",
        body: JSON.stringify({
          studentCode: trimmedCode,
          fullName: trimmedName,
          schoolClassId: formClassId,
          academicYearId: activeYearId || undefined,
        }),
      });
      const addedClassName = classes.find((c) => c.id === formClassId)?.name ?? "selected class";
      setStudentCode("");
      setFullName("");
      setFormClassId("");
      setMessage(`Student "${trimmedName}" added to ${addedClassName}!`);
      if (tab === "all") {
        setAllPage(1);
        await loadAllStudents();
      } else if (filterClassId) {
        await loadClassStudents();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add student");
    } finally {
      setSubmitting(false);
    }
  }

  function toDateInputValue(value: string | null): string {
    return value ? value.slice(0, 10) : "";
  }

  async function openEditModal(student: StudentItem) {
    setEditTarget(student);
    setEditError(null);
    setEditStudentCode(student.studentCode);
    setEditFullName(student.fullName);
    setEditDateOfBirth(toDateInputValue(student.dateOfBirth));
    setEditGender(student.gender ?? "");
    setEditGuardianName(student.guardianName ?? "");
    setEditGuardianPhone(student.guardianPhone ?? "");
    setEditAddress(student.address ?? "");
    setEditAdmissionDate(toDateInputValue(student.admissionDate));
    setEditIsActive(student.isActive);
    setLoadingEdit(true);

    try {
      const res = await apiRequest<ApiSuccess<StudentItem>>(`/students/${student.id}`);
      const fresh = res.data;
      setEditStudentCode(fresh.studentCode);
      setEditFullName(fresh.fullName);
      setEditDateOfBirth(toDateInputValue(fresh.dateOfBirth));
      setEditGender(fresh.gender ?? "");
      setEditGuardianName(fresh.guardianName ?? "");
      setEditGuardianPhone(fresh.guardianPhone ?? "");
      setEditAddress(fresh.address ?? "");
      setEditAdmissionDate(toDateInputValue(fresh.admissionDate));
      setEditIsActive(fresh.isActive);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Could not load student details");
    } finally {
      setLoadingEdit(false);
    }
  }

  function closeEditModal() {
    if (savingEdit) return;
    setEditTarget(null);
    setEditError(null);
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || savingEdit || loadingEdit) return;

    setEditError(null);
    setMessage(null);
    setError(null);

    const trimmedCode = editStudentCode.trim();
    const trimmedName = editFullName.trim();

    if (!trimmedCode) {
      setEditError("Student ID is required.");
      return;
    }
    if (trimmedName.length < 2) {
      setEditError("Student Name must be at least 2 characters.");
      return;
    }

    const optionalText = (value: string): string | null => {
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    setSavingEdit(true);
    try {
      await apiRequest(`/students/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          studentCode: trimmedCode,
          fullName: trimmedName,
          dateOfBirth: editDateOfBirth || null,
          gender: optionalText(editGender),
          guardianName: optionalText(editGuardianName),
          guardianPhone: optionalText(editGuardianPhone),
          address: optionalText(editAddress),
          admissionDate: editAdmissionDate || null,
          isActive: editIsActive,
        }),
      });
      setEditTarget(null);
      setMessage(`Student "${trimmedName}" updated successfully!`);
      if (tab === "all") {
        await loadAllStudents();
      } else if (filterClassId) {
        await loadClassStudents();
      }
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Could not update student");
    } finally {
      setSavingEdit(false);
    }
  }

  function openDeleteModal(student: StudentItem) {
    setDeleteTarget(student);
    setAdminPassword("");
    setShowPassword(false);
    setDeleteError(null);
  }

  function closeDeleteModal() {
    if (deleting) return;
    setDeleteTarget(null);
    setAdminPassword("");
    setShowPassword(false);
    setDeleteError(null);
  }

  async function handleConfirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget || deleting) return;

    if (!adminPassword.trim()) {
      setDeleteError("অনুগ্রহ করে Admin Password দিন।");
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    setMessage(null);
    setError(null);

    try {
      await apiRequest(`/students/${deleteTarget.id}`, {
        method: "DELETE",
        body: JSON.stringify({ adminPassword }),
      });
      const deletedName = deleteTarget.fullName;
      setDeleteTarget(null);
      setAdminPassword("");
      setShowPassword(false);
      setMessage(`Student "${deletedName}" সফলভাবে Delete করা হয়েছে।`);

      if (tab === "all") {
        await loadAllStudents();
      } else if (filterClassId) {
        await loadClassStudents();
      }
    } catch (err) {
      // Keep modal open on wrong password or constraint error so Admin can retry
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete student. Please try again."
      );
    } finally {
      setDeleting(false);
    }
  }

  function getEnrollmentClassLabel(student: StudentItem, preferredYearId?: string): string {
    const matched = preferredYearId
      ? student.enrollments.find((e) => e.academicYear.id === preferredYearId)
      : undefined;
    const target = matched ?? student.enrollments[0];
    return target ? target.schoolClass.name : "Not enrolled";
  }

  const selectedClassName = classes.find((c) => c.id === filterClassId)?.name;

  return (
    <AppShell title="Students" icon={<Users className="h-6 w-6 text-violet-600" />}>
      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:inline-flex">
        <button
          type="button"
          onClick={() => {
            setTab("all");
            setError(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "all"
              ? "bg-violet-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="h-4 w-4" />
          All Students
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("class-wise");
            setError(null);
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "class-wise"
              ? "bg-violet-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ListFilter className="h-4 w-4" />
          Class-wise Students
        </button>
      </div>

      {/* Alerts */}
      {message ? (
        <div className="mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {message}
        </div>
      ) : null}
      {setupError || error ? (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {setupError ?? error}
        </div>
      ) : null}

      {tab === "all" ? (
        <>
          {/* Add Student Form (Student ID + Name + Mandatory Class) */}
          <form
            onSubmit={handleCreate}
            noValidate
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1fr_1.4fr_1fr_auto]"
          >
            <div>
              <label htmlFor="studentCode" className="mb-1 block text-xs font-bold text-slate-600">
                Student ID *
              </label>
              <input
                id="studentCode"
                type="text"
                required
                placeholder="e.g. S-2027-001"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="fullName" className="mb-1 block text-xs font-bold text-slate-600">
                Student Name *
              </label>
              <input
                id="fullName"
                type="text"
                required
                placeholder="Full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="formClassId" className="mb-1 block text-xs font-bold text-slate-600">
                Class *
              </label>
              <select
                id="formClassId"
                required
                value={formClassId}
                onChange={(e) => setFormClassId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 focus:border-violet-500 focus:bg-white focus:outline-none"
              >
                <option value="">Select a class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60 lg:w-auto"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Student
              </button>
            </div>
          </form>

          {/* Search */}
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-5 w-5 text-slate-400" />
            <input
              type="search"
              placeholder="Search by name or Student ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAllPage(1);
              }}
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm shadow-sm sm:max-w-xs"
            />
          </div>

          {/* All Students List */}
          {loadingAll ? (
            <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-white p-10 text-sm font-semibold text-slate-500 shadow-sm">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              Loading students...
            </div>
          ) : allStudents.length === 0 ? (
            <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
              <Users className="h-14 w-14" />
              <p className="mt-2 text-sm font-bold">No students found</p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {allStudents.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                        <Users className="h-6 w-6" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{s.fullName}</p>
                        <p className="truncate text-xs text-slate-500">
                          {s.studentCode} • {getEnrollmentClassLabel(s, activeYearId)}
                        </p>
                      </div>
                    </div>
                    {isAdmin ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openEditModal(s)}
                          aria-label={`Edit ${s.fullName}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-100 bg-violet-50 text-violet-600 transition hover:bg-violet-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openDeleteModal(s)}
                          aria-label={`Delete ${s.fullName}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-red-600 transition hover:bg-red-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>

              {allPagination.totalPages > 1 ? (
                <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm">
                  <span>
                    Page {allPagination.page} of {allPagination.totalPages} ({allPagination.total}{" "}
                    total)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={allPagination.page <= 1}
                      onClick={() => setAllPage((p) => Math.max(1, p - 1))}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={allPagination.page >= allPagination.totalPages}
                      onClick={() => setAllPage((p) => p + 1)}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </>
      ) : (
        /* CLASS-WISE STUDENTS TAB */
        <section className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="min-w-[220px] flex-1 sm:max-w-xs">
              <label
                htmlFor="filterClassId"
                className="mb-1 block text-xs font-bold text-slate-600"
              >
                Select Class
              </label>
              <select
                id="filterClassId"
                value={filterClassId}
                onChange={(e) => {
                  setFilterClassId(e.target.value);
                  setClassPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-800 focus:border-violet-500 focus:bg-white focus:outline-none"
              >
                <option value="">Choose a class...</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            {years.length > 0 ? (
              <div className="min-w-[160px]">
                <label
                  htmlFor="filterYearId"
                  className="mb-1 block text-xs font-bold text-slate-600"
                >
                  Academic Year
                </label>
                <select
                  id="filterYearId"
                  value={filterYearId}
                  onChange={(e) => {
                    setFilterYearId(e.target.value);
                    setClassPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-800 focus:border-violet-500 focus:bg-white focus:outline-none"
                >
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          {!filterClassId ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center text-slate-400">
              <ListFilter className="h-14 w-14" />
              <p className="mt-3 text-sm font-bold text-slate-600">Select a class to view students</p>
            </div>
          ) : loadingClass ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-white p-10 text-sm font-semibold text-slate-500 shadow-sm">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              Loading {selectedClassName ?? "class"} students...
            </div>
          ) : classStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center text-slate-400">
              <Users className="h-14 w-14" />
              <p className="mt-3 text-sm font-bold text-slate-600">
                No students enrolled in {selectedClassName ?? "this class"}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {selectedClassName} Students
                </h2>
                <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
                  {classPagination.total} Student{classPagination.total === 1 ? "" : "s"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3">SL</th>
                      <th className="px-4 py-3">Student ID</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Class</th>
                      {isAdmin ? <th className="px-4 py-3 text-right">Action</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classStudents.map((student, index) => (
                      <tr key={student.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-500">
                          {(classPagination.page - 1) * classPagination.pageSize + index + 1}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                          {student.studentCode}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{student.fullName}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                            {getEnrollmentClassLabel(student, filterYearId)}
                          </span>
                        </td>
                        {isAdmin ? (
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => void openEditModal(student)}
                                className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700 transition hover:bg-violet-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteModal(student)}
                                className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {classPagination.totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm font-semibold text-slate-600">
                  <span>
                    Page {classPagination.page} of {classPagination.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={classPagination.page <= 1}
                      onClick={() => setClassPage((p) => Math.max(1, p - 1))}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={classPagination.page >= classPagination.totalPages}
                      onClick={() => setClassPage((p) => p + 1)}
                      className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* Edit Student Modal */}
      {editTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-student-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
        >
          <form
            onSubmit={handleEditSubmit}
            noValidate
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                  <Pencil className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="edit-student-title" className="text-lg font-bold text-slate-900">
                    Edit Student
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    {editTarget.fullName} • {editTarget.studentCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingEdit || loadingEdit}
                onClick={closeEditModal}
                aria-label="Close"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingEdit ? (
              <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl bg-slate-50 p-8 text-sm font-semibold text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
                Loading student details...
              </div>
            ) : (
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-student-code"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Student ID *
                  </label>
                  <input
                    id="edit-student-code"
                    type="text"
                    required
                    disabled={savingEdit}
                    value={editStudentCode}
                    onChange={(e) => setEditStudentCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-full-name"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Student Name *
                  </label>
                  <input
                    id="edit-full-name"
                    type="text"
                    required
                    disabled={savingEdit}
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-date-of-birth"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="edit-date-of-birth"
                    type="date"
                    disabled={savingEdit}
                    value={editDateOfBirth}
                    onChange={(e) => setEditDateOfBirth(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-gender"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Gender
                  </label>
                  <input
                    id="edit-gender"
                    type="text"
                    maxLength={30}
                    disabled={savingEdit}
                    value={editGender}
                    onChange={(e) => setEditGender(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-guardian-name"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Guardian Name
                  </label>
                  <input
                    id="edit-guardian-name"
                    type="text"
                    maxLength={120}
                    disabled={savingEdit}
                    value={editGuardianName}
                    onChange={(e) => setEditGuardianName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-guardian-phone"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Guardian Phone
                  </label>
                  <input
                    id="edit-guardian-phone"
                    type="tel"
                    maxLength={30}
                    disabled={savingEdit}
                    value={editGuardianPhone}
                    onChange={(e) => setEditGuardianPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="edit-address"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Address
                  </label>
                  <input
                    id="edit-address"
                    type="text"
                    maxLength={255}
                    disabled={savingEdit}
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-admission-date"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Admission Date
                  </label>
                  <input
                    id="edit-admission-date"
                    type="date"
                    disabled={savingEdit}
                    value={editAdmissionDate}
                    onChange={(e) => setEditAdmissionDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="flex items-end">
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-700">
                    <input
                      type="checkbox"
                      disabled={savingEdit}
                      checked={editIsActive}
                      onChange={(e) => setEditIsActive(e.target.checked)}
                      className="h-4 w-4 accent-violet-600"
                    />
                    Active Student
                  </label>
                </div>
              </div>
            )}

            {editError ? (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {editError}
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={savingEdit || loadingEdit}
                onClick={closeEditModal}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit || loadingEdit}
                className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-50"
              >
                {savingEdit ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Pencil className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Secure Student Deletion Confirmation Modal */}
      {deleteTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
        >
          <form
            onSubmit={handleConfirmDelete}
            noValidate
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
                  <AlertTriangle className="h-6 w-6" />
                </span>
                <h2 className="text-lg font-bold text-slate-900">Delete Student</h2>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={closeDeleteModal}
                aria-label="Close"
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-40"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 text-sm font-semibold text-red-700">
              আপনি কি নিশ্চিত যে এই Student-কে Delete করতে চান?
            </p>

            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <p className="font-bold text-slate-900">{deleteTarget.fullName}</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-slate-600">
                Student ID: {deleteTarget.studentCode}
              </p>
            </div>

            <div className="mt-4">
              <label
                htmlFor="delete-admin-password"
                className="mb-1.5 block text-xs font-bold text-slate-700"
              >
                Admin Password *
              </label>
              <div className="relative">
                <input
                  id="delete-admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  disabled={deleting}
                  placeholder="Enter your login password"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    if (deleteError) setDeleteError(null);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-4 pr-11 text-sm focus:border-red-500 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {deleteError ? (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {deleteError}
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={closeDeleteModal}
                className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || !adminPassword.trim()}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Confirm Delete
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
