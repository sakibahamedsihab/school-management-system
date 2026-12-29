"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/features/auth/auth-context";
import { fetchApiHealth } from "@/lib/api";

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [apiStatus, setApiStatus] = useState<string>("Checking...");

  useEffect(() => {
    fetchApiHealth()
      .then((res) => setApiStatus(`${res.data.status} (DB: ${res.data.database})`))
      .catch(() => setApiStatus("Unavailable"));
  }, []);

  const cards = [
    ...(isAdmin
      ? [
          {
            href: "/academic",
            title: "Academic Setup",
            desc: "Manage Jan–Dec academic years, classes (Play–Class 10), and subjects.",
          },
          {
            href: "/teachers",
            title: "Teachers & Assignments",
            desc: "Create teacher accounts and assign class-teacher / subject-teacher roles.",
          },
          {
            href: "/students",
            title: "Students & Enrollments",
            desc: "Register students, enroll by year, and promote while preserving history.",
          },
        ]
      : []),
    {
      href: "/attendance",
      title: "Daily Attendance",
      desc: "Record class attendance with 30-minute teacher edit window enforcement.",
    },
    {
      href: "/marks",
      title: "Whole-Class Marks",
      desc: "Enter, save draft, and submit/lock marks across the six annual assessments.",
    },
    {
      href: "/results",
      title: "Results & Report Cards",
      desc: "Preview totals out of 300/subject, publish snapshots, and print report cards.",
    },
  ];

  return (
    <AppShell
      title={`Welcome, ${user?.teacher?.fullName ?? user?.email ?? ""}`}
      description={`Role: ${user?.roles.join(", ") ?? ""} • API status: ${apiStatus}`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow"
          >
            <h2 className="text-base font-semibold text-slate-900">{card.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{card.desc}</p>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
