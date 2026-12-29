import { ArrowRight, GraduationCap } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-slate-50 px-6">
      <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <span className="flex h-24 w-24 items-center justify-center rounded-3xl bg-blue-600 text-white shadow-lg shadow-blue-200">
          <GraduationCap className="h-14 w-14" />
        </span>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
          Nababer Bag Model High School
        </h1>
        <Link
          href="/login"
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-4 text-lg font-bold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700"
        >
          Sign In
          <ArrowRight className="h-5 w-5" />
        </Link>
      </div>
    </main>
  );
}
