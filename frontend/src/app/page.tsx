import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wide text-blue-600">
          Single-School Portal
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          School Management System
        </h1>
        <p className="mt-3 text-slate-600">
          Manage academic years, classes, subjects, teacher assignments, daily
          attendance, six annual assessments, results, and individual English
          report cards.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
