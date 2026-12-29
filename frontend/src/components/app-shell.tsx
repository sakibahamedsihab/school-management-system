"use client";

import {
  BookOpen,
  CalendarCheck,
  FileSpreadsheet,
  GraduationCap,
  Home,
  IdCard,
  LogOut,
  Trophy,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConfirmModal } from "@/components/confirm-modal";
import { useAuth } from "@/features/auth/auth-context";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/marks", label: "Marks", icon: FileSpreadsheet },
  { href: "/results", label: "Results", icon: Trophy },
  { href: "/admit-cards", label: "Admit Cards", icon: IdCard, adminOnly: true },
  { href: "/students", label: "Students", icon: Users, adminOnly: true },
  { href: "/teachers", label: "Teachers", icon: UserCheck, adminOnly: true },
  { href: "/academic", label: "Classes", icon: BookOpen, adminOnly: true },
];

export function AppShell({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading, isAdmin, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <GraduationCap className="h-12 w-12 animate-pulse text-blue-600" />
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </span>
            <span className="hidden text-base font-bold text-slate-900 sm:inline">
              Nababer Bag Model High School
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              {isAdmin ? "Admin" : "Teacher"}
            </span>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              aria-label="Sign out"
              className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto px-4 pb-2.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex items-center gap-3">
          {icon ? (
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-200">
              {icon}
            </span>
          ) : null}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        </div>
        {children}
      </main>

      <ConfirmModal
        open={confirmLogout}
        title="Sign Out?"
        description="Are you sure you want to exit your account?"
        confirmLabel="Sign Out"
        variant="warning"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={async () => {
          setConfirmLogout(false);
          await logout();
          router.replace("/login");
        }}
      />
    </div>
  );
}
