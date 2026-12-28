import { API_BASE_URL } from "@/lib/api";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium uppercase tracking-wide text-blue-600">
          Phase 0 — Project Foundation
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          School Management System
        </h1>
        <p className="mt-3 text-slate-600">
          Frontend (Next.js App Router + TypeScript) and backend (Express.js +
          TypeScript REST API) are initialized as separate applications under
          the repository root.
        </p>
        <dl className="mt-6 grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-slate-500">Frontend</dt>
            <dd className="mt-1 font-mono text-slate-900">frontend/</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-500">API Base URL</dt>
            <dd className="mt-1 break-all font-mono text-slate-900">
              {API_BASE_URL}
            </dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
