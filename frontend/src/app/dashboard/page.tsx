"use client";

import {
  BookOpen,
  CalendarCheck,
  FileSpreadsheet,
  Home,
  IdCard,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";
import type { AcademicYear, ApiSuccess } from "@/lib/types";

interface Tile {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  color: string;
  adminOnly?: boolean;
}

const TILES: Tile[] = [
  {
    href: "/attendance",
    label: "Attendance",
    icon: CalendarCheck,
    bg: "bg-emerald-50 group-hover:bg-emerald-100",
    color: "text-emerald-600",
  },
  {
    href: "/marks",
    label: "Marks",
    icon: FileSpreadsheet,
    bg: "bg-blue-50 group-hover:bg-blue-100",
    color: "text-blue-600",
  },
  {
    href: "/results",
    label: "Results",
    icon: Trophy,
    bg: "bg-amber-50 group-hover:bg-amber-100",
    color: "text-amber-600",
  },
  {
    href: "/admit-cards",
    label: "Admit Cards",
    icon: IdCard,
    bg: "bg-indigo-50 group-hover:bg-indigo-100",
    color: "text-indigo-600",
    adminOnly: true,
  },
  {
    href: "/students",
    label: "Students",
    icon: Users,
    bg: "bg-violet-50 group-hover:bg-violet-100",
    color: "text-violet-600",
    adminOnly: true,
  },
  {
    href: "/teachers",
    label: "Teachers",
    icon: UserCheck,
    bg: "bg-rose-50 group-hover:bg-rose-100",
    color: "text-rose-600",
    adminOnly: true,
  },
  {
    href: "/academic",
    label: "Classes",
    icon: BookOpen,
    bg: "bg-cyan-50 group-hover:bg-cyan-100",
    color: "text-cyan-600",
    adminOnly: true,
  },
];

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [currentAcademicYear, setCurrentAcademicYear] = useState<AcademicYear | null>(null);
  const visible = TILES.filter((t) => !t.adminOnly || isAdmin);

  useEffect(() => {
    if (!isAdmin) return;
    apiRequest<ApiSuccess<{ items: AcademicYear[] }>>("/academic-years")
      .then((response) => setCurrentAcademicYear(response.data.items.find((year) => year.isActive) ?? null))
      .catch(() => setCurrentAcademicYear(null));
  }, [isAdmin]);

  return (
    <AppShell
      title={user?.teacher?.fullName ?? "Dashboard"}
      icon={<Home className="h-6 w-6 text-blue-600" />}
    >
      {isAdmin ? (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800">
          <span>Current Academic Year:</span>
          <span>{currentAcademicYear?.name ?? "Not configured"}</span>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
        {visible.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
            >
              <span
                className={`flex h-20 w-20 items-center justify-center rounded-3xl transition sm:h-24 sm:w-24 ${tile.bg}`}
              >
                <Icon className={`h-11 w-11 sm:h-12 sm:w-12 ${tile.color}`} />
              </span>
              <span className="mt-4 text-lg font-bold text-slate-900">
                {tile.label}
              </span>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}
