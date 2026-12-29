# AGENTS.md — Mandatory Workflow & Safety Rules

This file defines the permanent rules for all AI coding assistants working on the **Nababer Bag Model High School — School Management System** (`frontend/` Next.js on Vercel, `backend/` Express + TypeScript + Prisma 7 on Render, **Neon PostgreSQL**).

**Always read and follow these rules before making any change, even in a fresh session.**

---

## 1. Before Starting Work
- Check the current Git branch and working tree (`git status`, `git branch --show-current`).
- **NEVER** develop, commit, or push directly to `main`.
- Create a dedicated feature branch from the latest `main`:
  - `feat/<short-name>` for new features
  - `fix/<short-name>` for bug fixes
  - `chore/<short-name>` for tooling, docs, CI, or refactors
- Inspect existing uncommitted changes before touching anything.
- Follow the existing architecture (`frontend/` and `backend/` as separate sibling apps), coding conventions, and Prisma schema.

## 2. Feature Development
- Understand the requirement first and implement in small, verifiable steps.
- Do not modify unrelated files or break existing working code.
- Keep `backend/`, `frontend/`, and the database schema consistent.
- Add appropriate unit tests where applicable.

## 3. Production Database Safety (CRITICAL)
- **NEVER** run tests or experiments against the production Neon database.
- **NEVER** run `prisma db push`, `prisma migrate reset`, or any destructive command against production.
- **NEVER** run `seed.ts` or `seed-prod.ts` automatically during deployment.
- If a Prisma migration is needed:
  1. Generate it against the **local** database only (`npx prisma migrate dev --name ...`).
  2. Inspect the generated SQL for any destructive statements (`DROP`, narrowing types, `NOT NULL` without default).
  3. Explain the migration impact to the user and **wait for explicit approval** before applying anything to production.
  4. Stop immediately and warn the user if any data loss risk exists.
- Always preserve existing Student, Teacher, Attendance, Marks, Results, and Academic Year records.

## 4. Mandatory Checks Before Finishing
Run all applicable checks from the repository root and report real results (never hide failures):

1. `npm run prisma:generate --workspace=backend`
2. `npm run typecheck` (backend & frontend)
3. `npm run lint` (backend & frontend)
4. DB-free backend unit tests:
   ```powershell
   npx --workspace=backend tsx --test `
     src/modules/assignments/authorization.service.test.ts `
     src/modules/reports/report-card.template.test.ts `
     src/modules/results/results.calculator.test.ts
   ```
   *(Note: `backend/src/app.test.ts` connects to a live PostgreSQL database — run `npm test --workspace=backend` only against a local DB, never production.)*
5. `npm run build` (backend & frontend)

## 5. Safe GitHub Update
- Review `git status` and `git diff` to verify **no `.env` files, passwords, secrets, database URLs, or personal data** are staged.
- Commit **only** the files relevant to the current feature on the **feature branch**.
- Push the feature branch to `origin` and open a **Pull Request** targeting `main` (include change summary and test results).
- **NEVER** push or merge directly into `main`.
- **NEVER** merge a Pull Request without explicit user approval.

## 6. Production Deployment
- After the user approves and merges the PR into `main`, Vercel (frontend) and Render (backend) auto-deploy.
- Render `startCommand` is `npx prisma migrate deploy && npm start`.
- Verify backend health check (`/api/v1/health`) and basic frontend functionality after deployment.
- Report any deployment issues immediately. Never modify or delete production data without approval.

## 7. Required Final Report (in Bengali)
After every feature or bug fix, give the user a clear report **in Bengali** covering:

1. কী Feature তৈরি বা পরিবর্তন করা হয়েছে?
2. কোন কোন ফাইল পরিবর্তন হয়েছে?
3. কী কী পরীক্ষা করা হয়েছে এবং ফলাফল কী?
4. Database Migration প্রয়োজন হয়েছে কি না?
5. Git Branch-এর নাম কী?
6. Commit করা হয়েছে কি না?
7. GitHub-এ Push ও Pull Request তৈরি হয়েছে কি না?
8. আমার এখন কী করতে হবে?

---

*See also: [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md) and [.github/workflows/ci.yml](.github/workflows/ci.yml).*
