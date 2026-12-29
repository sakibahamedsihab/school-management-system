"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import type { ApiSuccess } from "@/lib/types";

interface PublishedResultItem {
  id: string;
  enrollmentId: string;
  version: number;
  status: string;
  totalObtainedMarks: string;
  totalMaxMarks: number;
  hasFailedSubject: boolean;
  isIncomplete: boolean;
  enrollment: {
    rollNumber: number | null;
    student: { fullName: string; studentCode: string };
    schoolClass: { name: string };
  };
  academicYear: { name: string };
}

export default function ResultsPage() {
  const [items, setItems] = useState<PublishedResultItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ApiSuccess<{ items: PublishedResultItem[] }>>("/results")
      .then((res) => setItems(res.data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load results"));
  }, []);

  return (
    <AppShell
      title="Results & Report Cards"
      description="View published result snapshots and open print-ready English report cards."
    >
      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Student</th>
                <th className="py-2 pr-4 font-medium">Class / Year</th>
                <th className="py-2 pr-4 font-medium">Total</th>
                <th className="py-2 pr-4 font-medium">Version</th>
                <th className="py-2 font-medium">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-4 text-slate-500">
                    No published results yet.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-4 font-medium text-slate-900">
                      {item.enrollment.student.fullName}
                    </td>
                    <td className="py-2 pr-4 text-slate-600">
                      {item.enrollment.schoolClass.name} ({item.academicYear.name})
                    </td>
                    <td className="py-2 pr-4 text-slate-700">
                      {item.totalObtainedMarks} / {item.totalMaxMarks}
                      {item.hasFailedSubject ? (
                        <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
                          Fail
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-4 text-slate-600">v{item.version}</td>
                    <td className="py-2">
                      <a
                        href={`${API_BASE_URL}/reports/enrollments/${item.enrollmentId}/report-card.html?version=${item.version}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        Open Report Card
                      </a>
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
