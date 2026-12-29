# Development & Deployment Workflow

This repository powers the live **Nababer Bag Model High School** School Management System:

- **Frontend:** Next.js App Router + TypeScript (`frontend/`) — deployed on **Vercel**
- **Backend:** Express.js + TypeScript + Prisma 7 (`backend/`) — deployed on **Render**
- **Database:** **Neon PostgreSQL** (production data must always be protected)
- **Production branch:** `main`

The required workflow for every change is:

```text
Feature branch → Local checks → Pull Request → GitHub CI passes → Merge to main → Auto deploy
```

---

## 1. Creating a Feature Branch

Never develop directly on `main`. Always start from the latest `main`:

```powershell
git checkout main
git pull origin main
git checkout -b feat/your-feature-name
```

Recommended branch prefixes:
- `feat/` — new features (e.g. `feat/student-promotion-ui`)
- `fix/` — bug fixes (e.g. `fix/attendance-edit-window`)
- `chore/` — tooling, docs, CI, dependencies (e.g. `chore/update-ci`)

---

## 2. Running Checks Locally

Run these commands from the repository root before opening a Pull Request:

```powershell
# 1. Regenerate Prisma Client if schema changed (no DB connection required)
npm run prisma:generate --workspace=backend

# 2. Typecheck both backend and frontend
npm run typecheck

# 3. Lint both backend and frontend
npm run lint

# 4. Run DB-free backend unit tests
npx --workspace=backend tsx --test `
  src/modules/assignments/authorization.service.test.ts `
  src/modules/reports/report-card.template.test.ts `
  src/modules/results/results.calculator.test.ts

# 5. Production build for both backend and frontend
npm run build
```

> **Note on `backend/src/app.test.ts`:** That smoke test checks `GET /api/v1/health` against a **live PostgreSQL database**. Run `npm test --workspace=backend` **only** against your **local** development database — never against Neon production.

---

## 3. Pushing a Feature Branch & Opening a Pull Request

```powershell
git status
git add <changed-files>
git commit -m "feat(scope): short description"
git push -u origin feat/your-feature-name
```

Then on GitHub:
1. Open a Pull Request from `feat/your-feature-name` into **`main`**.
2. Wait for the **CI** workflow (`Build, Lint, Typecheck & Unit Tests`) to pass.
3. Review the diff carefully — especially any file under `backend/prisma/`.
4. Merge only after CI is green and review is complete.

---

## 4. What GitHub CI Runs (`.github/workflows/ci.yml`)

On every Pull Request targeting `main` and every push to `main`:

1. `npm ci` (uses committed root `package-lock.json`)
2. `npm run prisma:generate --workspace=backend` (no database connection)
3. `npm run typecheck` (backend & frontend)
4. `npm run lint` (backend & frontend)
5. DB-free backend unit tests (`authorization.service.test.ts`, `report-card.template.test.ts`, `results.calculator.test.ts`)
6. `npm run build` (backend & frontend)

CI **never** uses production secrets, **never** connects to Neon, **never** runs migrations, and **never** runs seed scripts.

---

## 5. Production Deployments

Merging or pushing to `main` triggers:

- **Vercel (Frontend):** automatically builds and deploys `frontend/`.
  - Required env: `NEXT_PUBLIC_API_BASE_URL=https://<render-backend-domain>/api/v1`
- **Render (Backend):** automatically runs:
  - Build: `npm install --include=dev && npx prisma generate && npm run build`
  - Start: `npx prisma migrate deploy && npm start`
  - Health Check: `/api/v1/health`

### Analysis of Render Start Command (`npx prisma migrate deploy && npm start`)

- **How it works:** On each container boot, Prisma checks `_prisma_migrations` and applies only **new, unapplied** committed migration files under `backend/prisma/migrations/`. Already-applied migrations are skipped.
- **When it is safe:** Additive, reviewed migrations (new tables, new nullable columns, new indexes).
- **Risks to watch:**
  1. If a migration fails, the server **does not start** (`&&` short-circuits), preventing incompatible code from serving traffic — good for safety, but causes downtime until fixed or rolled back.
  2. On Render Free plan, `preDeployCommand` is unavailable, so migrations run in `startCommand`. If you ever scale to multiple instances or need zero-downtime migrations, upgrade to a plan supporting `preDeployCommand` and use expand-and-contract migrations.
  3. **Destructive migrations** (`DROP COLUMN`, `DROP TABLE`, narrowing types, adding `NOT NULL` without a default) can permanently destroy live school records. Never merge them without an explicit review and a verified Neon backup/snapshot first.

---

## 6. Production Database Safety Rules

1. **Never** run `seed.ts` or `seed-prod.ts` automatically during deployment.
2. **Never** run `prisma db push` against production Neon.
3. **Never** run `prisma migrate reset` or drop/recreate the production database.
4. Always make schema changes via **reviewed Prisma migrations**:
   - Edit `backend/prisma/schema.prisma`.
   - Generate the migration against your **local** PostgreSQL DB:
     ```powershell
     cd backend
     npx prisma migrate dev --name describe_your_change
     ```
   - Inspect the generated `backend/prisma/migrations/<timestamp>_describe_your_change/migration.sql` file line by line for `DROP` / destructive statements.
   - Commit both `schema.prisma` and the new migration folder in your feature branch PR.
5. Before any risky migration, create a **Neon branch/restore point** or manual `pg_dump` backup.
6. Preserve all existing student, teacher, attendance, marks, and academic records.

---

## 7. Rollback Procedure

If a production deployment breaks after merging to `main`:

1. **Frontend (Vercel):** Open the Vercel dashboard → **Deployments** → pick the last known good deployment → **Promote to Production** (instant).
2. **Backend (Render):** Open Render dashboard → **Events / Deploys** → redeploy the previous working commit.
3. **Codebase (`main`):** Create a safe revert commit (do **not** force-push `main`):
   ```powershell
   git checkout main
   git pull origin main
   git revert <bad-commit-hash>
   git push origin main
   ```
4. **Database (if a bad migration ran):** Use **Neon Point-in-Time Restore / Branching** or restore from backup, and write a new forward-fix migration rather than rewriting already-applied migration files.

---

## 8. Recommended GitHub Branch Protection (Manual Setup)

To enforce `Feature branch → PR → CI passes → Merge to main`:

1. Open GitHub → Repository **Settings** → **Rules** → **Rulesets** (or **Branches** → **Add branch protection rule**).
2. Target branch: `main`.
3. Enable:
   - **Require a pull request before merging**
   - **Require status checks to pass before merging** → select **`Build, Lint, Typecheck & Unit Tests`**
   - **Require branches to be up to date before merging**
   - **Block force pushes**
   - **Restrict deletions**
4. Save the rule.
