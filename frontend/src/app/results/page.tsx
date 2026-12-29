"use client";

import { FileText, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import type { ApiSuccess } from "@/lib/types";

interface PublishedResultItem {
  id: string;
  enrollmentId: string;
  version: number;
  totalObtainedMarks: string;
  totalMaxMarks: number;
  hasFailedSubject: boolean;
  meritPosition: number | null;
  enrollment: {
    student: { fullName: string };
    schoolClass: { name: string };
  };
}

export default function ResultsPage() {
  const [items, setItems] = useState<PublishedResultItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ApiSuccess<{ items: PublishedResultItem[] }>>("/results")
      .then((res) => setItems(res.data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load"));
  }, []);

  return (
    <AppShell title="Results" icon={<Trophy className="h-6 w-6 text-amber-600" />}>
      {error ? (
        <div className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      {items.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-slate-400">
          <Trophy className="h-16 w-16" />
          <p className="mt-3 text-sm font-bold">No published results</p>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <Trophy className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-900">
                  {item.enrollment.student.fullName}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  {item.enrollment.schoolClass.name} • {item.totalObtainedMarks}/{item.totalMaxMarks}
                  {item.meritPosition ? ` • #${item.meritPosition}` : ""}
                </p>
              </div>
            </div>

            <a
              href={`${API_BASE_URL}/reports/enrollments/${item.enrollmentId}/report-card.html?version=${item.version}`}
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <FileText className="h-4 w-4" />
              Card
            </a>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
