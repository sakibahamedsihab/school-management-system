# School Management System — Development Tasks

## Working Rules

- Build in small, verifiable tasks. Do not generate the entire application in one step.
- Read `plan.md` and `architecture.md` before starting implementation.
- Use TypeScript in both Next.js and Express.
- Keep `frontend/` and `backend/` as separate sibling applications under the root. Do not create `apps/web`, `apps/api`, or a `packages/shared` directory.
- Express is the single backend for the web/PWA and future Android client.
- Keep routes, controllers, services, and validation schemas separate.
- Do not put core business logic only in Next.js Route Handlers.
- Do not invent grading, GPA, merit, or report-card rules. Record confirmed policy and unresolved questions clearly.
- After each task, report changed files, commands, and test results.
- Do not proceed to the next task until the current task works.

## Phase 0 — Requirements and Project Foundation

### Task 0.1: Record school rules

- [x] Single-school system.
- [x] Classes: Play, Nursery, Class 1–10; no sections.
- [x] Academic year: January–December.
- [x] Preserve student enrollment history after promotion.
- [x] Initial users: Admin and Teacher; no student/parent login and no multi-school Super Admin.
- [x] Teacher accounts are created by Admin.
- [x] Teachers may have multiple assignments/roles.
- [x] Daily class attendance, once per day, statuses Present/Absent.
- [x] Teacher attendance edit window: 30 minutes after submission.
- [x] Six assessments and per-subject maximum marks are defined.
- [x] Whole-class marks entry and teacher submission lock are required.
- [x] Final marks are added without assessment weighting.
- [x] A result must still be generated when a student fails a subject.
- [x] English individual report-card PDF is required; design details remain open.
- [x] Confirm exact Bangladesh grade bands and GPA/fail policy for applicable class levels.
- [x] Confirm rounding rules.
- [x] Confirm class merit calculation and tie handling.
- [ ] Confirm final report-card fields and layout.
- [ ] Confirm exceptional Admin attendance correction policy after 30 minutes.

**Acceptance:** Requirements are documented and unresolved policy decisions are visible, not guessed.

### Task 0.2: Create repository structure

- [x] Create the root project folder.
- [x] Create `frontend/` and initialize Next.js App Router + TypeScript.
- [x] Create `backend/` and initialize Express + TypeScript.
- [x] Keep independent `package.json` files and development commands.
- [x] Add a root `package.json` with npm Workspaces only if useful; do not change the folder layout.
- [x] Add root `.gitignore` and `README.md`.
- [x] Add `frontend/.env.example` and `backend/.env.example`.
- [x] Add linting and formatting configuration.

**Acceptance:** Frontend and backend start independently from their own folders and can also be run with documented root commands if Workspaces are configured.

### Task 0.3: Configure PostgreSQL

- [x] Install PostgreSQL and pgAdmin.
- [x] Create the `school_management` database.
- [x] Record username/password/host/port securely.
- [x] Put `DATABASE_URL` only in `backend/.env`.
- [x] Ensure `.env` is ignored by Git.

**Acceptance:** pgAdmin connects and backend environment is configured securely.

### Task 0.4: Configure Prisma 7

- [x] Install Prisma 7, Prisma Client, `@prisma/adapter-pg`, and `pg` in `backend/`.
- [x] Initialize Prisma with PostgreSQL.
- [x] Review the generated Prisma config filename and schema path.
- [x] Configure the datasource URL using the installed Prisma 7 convention.
- [x] Instantiate Prisma Client with the PostgreSQL adapter.
- [x] Run `npx prisma validate`.
- [x] Run the first migration when the initial schema is ready.
- [x] Add an Express database health check.

**Acceptance:** Express executes a database query and `/api/v1/health` reports API/database status.

## Phase 1 — Schema and Authentication

### Task 1.1: Design Prisma schema

- [x] Add `User`, `Role`, `UserRole`, and `Teacher`.
- [x] Use initial roles `ADMIN` and `TEACHER`; do not add multi-school Super Admin functionality.
- [x] Add `AcademicYear`, `SchoolClass`, `Subject`, `Student`, and `Enrollment`.
- [x] Add class-teacher and subject-teacher assignment models.
- [x] Do not add sections in the current schema unless a later requirement changes.
- [x] Add `Attendance` with `PRESENT` and `ABSENT` statuses and unique enrollment/date constraint.
- [x] Add `Exam`, `Assessment`, `Mark`, submission status, and audit data.
- [x] Add grading/result policy and published result snapshot/version models.
- [x] Add foreign keys, indexes, unique constraints, and appropriate numeric fields.

**Acceptance:** Prisma validation and migration succeed; relationships and constraints are documented.

### Task 1.2: Authentication

- [x] Implement login, refresh, and logout in Express using JWT.
- [x] Hash passwords using Argon2 or bcrypt.
- [x] Use short-lived access tokens and refresh-token rotation/revocation.
- [x] Choose safe web/PWA token delivery and future Android secure storage.
- [x] Implement `GET /api/v1/auth/me`.
- [x] Add authentication middleware, input validation, and login rate limiting.
- [x] Configure Next.js API calls to the separate Express origin.

**Acceptance:** Protected endpoints reject unauthenticated users; expired/revoked refresh tokens cannot obtain new access tokens; passwords are never stored in plain text.

### Task 1.3: Authorization

- [x] Implement Admin and Teacher role checks.
- [x] Implement class-teacher assignment checks for attendance.
- [x] Implement subject-teacher assignment checks for marks.
- [x] Support multiple assignments and combined class-teacher/subject-teacher responsibilities.
- [x] Ensure a class teacher cannot take attendance for another class.
- [x] Ensure a subject teacher cannot access another subject's marks.
- [x] Allow Admin mark corrections only through an explicit audited override path.
- [x] Test direct API access with unauthorized IDs.

**Acceptance:** A teacher cannot access another class or subject by changing request parameters.

## Phase 2 — Admin Academic Setup

- [x] Create academic years with January–December dates.
- [x] Seed/configure classes: Play, Nursery, Class 1–10.
- [x] CRUD subjects by class; subject counts must be data-driven.
- [x] Create teacher profiles and user accounts from Admin workflows.
- [x] Assign class teachers to classes/academic years.
- [x] Assign subject teachers to class/subject/academic-year combinations.
- [x] CRUD student profiles.
- [x] Enroll students in a class for an academic year.
- [x] Implement promotion while preserving historical enrollment and results.
- [x] Add search, filtering, and pagination.

**Acceptance:** Admin can configure a sample academic year, classes, subjects, teachers, assignments, and students without creating sections.

## Phase 3 — Attendance

- [x] Fetch the full roster for the authenticated class teacher's assigned class.
- [x] Record one daily attendance batch for the whole class.
- [x] Support only `PRESENT` and `ABSENT` statuses.
- [x] Prevent duplicate attendance for an enrollment/date.
- [x] Store submitter and timestamps.
- [x] Enforce the 30-minute teacher edit window on the backend.
- [x] Add audited Admin correction if approved by school policy.
- [x] Build date selection and full-class attendance UI.
- [x] Add daily, monthly, yearly, and individual attendance reports/percentages.

**Acceptance:** Assigned class teacher can submit and edit attendance within 30 minutes; unauthorized teachers cannot access or modify it.

## Phase 4 — Exams and Marks

- [x] Admin configures the six annual assessments in the required order.
- [x] Set maximum marks per subject: T1 25, T2 25, Half-Yearly 100, T3 25, T4 25, Yearly 100.
- [x] Calculate exam maximum dynamically as subject count multiplied by per-subject maximum.
- [x] Fetch only assessments assigned to the logged-in subject teacher.
- [x] Fetch the full enrolled class roster for a marks-entry batch.
- [x] Enter marks for the whole class in one workflow.
- [x] Validate marks are within 0 and the subject/assessment maximum.
- [x] Keep missing marks distinct from zero.
- [x] Submit and lock teacher marks.
- [x] Allow Admin override after submission with previous/new value, actor, timestamp, and reason audit data.
- [x] Build assessment selector and whole-class marks-entry UI.

**Acceptance:** Subject teacher can enter and submit marks only for assigned subject assessments; submitted marks are locked for the teacher.

## Phase 5 — Result Calculation and Publication

- [x] Add the six assessment marks for each subject without assessment weighting.
- [x] Calculate each subject total out of 300.
- [x] Calculate overall obtained marks by adding all subject totals.
- [x] Calculate overall maximum dynamically as subject count × 300.
- [x] Implement Bangladesh grading policy only after exact bands and class-specific rules are confirmed.
- [x] Define subject-fail impact on overall GPA/status and rounding before publication.
- [x] Generate a result even when one or more subjects are failed; do not suppress marks/grades.
- [x] Implement and test normal, boundary, failed-subject, and incomplete-mark cases.
- [x] Save a result snapshot/version.
- [x] Admin reviews and publishes results.
- [x] Prevent publication if required marks are missing unless an approved incomplete-result policy permits it.
- [x] Implement class merit after its formula and tie rule are approved.

**Acceptance:** Results match school-approved sample calculations and preserve published versions.

## Phase 6 — Individual PDF Report Card

- [x] Create an English report-card template.
- [x] Show all six assessments in one report card.
- [x] Show subject-wise marks and totals; add overall fields according to approved design.
- [ ] Generate an individual student's PDF through an authorized backend endpoint.
- [ ] Add school branding and final approved fields when supplied.
- [x] Test page size, margins, page breaks, and long student names.
- [x] Ensure PDF uses the correct published result snapshot.

**Acceptance:** An authorized Admin/teacher can generate the correct individual student's English report-card PDF. Exact final layout is subject to later approval.

## Phase 7 — Next.js Web Application

- [x] Build login page and role-aware dashboard.
- [x] Build Admin academic setup screens.
- [x] Build teacher/class/subject assignment screens.
- [x] Build class-teacher attendance screen.
- [x] Build subject-teacher whole-class marks-entry screen.
- [x] Build result and individual report-card screens.
- [x] Add loading, empty, error, and success states.
- [x] Make workflows responsive for desktop, tablet, and mobile browsers.
- [ ] Check accessibility and keyboard navigation.

**Acceptance:** Admin and teachers can complete their assigned workflows through the web frontend.

## Phase 8 — PWA and Android Readiness

### PWA — required in the first release

- [x] Add web app manifest and app icons.
- [x] Use a maintained Next.js-compatible service-worker approach.
- [x] Define safe caching rules.
- [x] Do not casually cache private student data or authenticated API responses.
- [x] Offline attendance/marks entry is not in current scope.
- [ ] Test installation, launch, and update behavior.

### Future Android application

- [ ] Create a React Native + Expo Android app after the web/API MVP is stable.
- [ ] Reuse Express API endpoints and authentication services.
- [ ] Use platform-secure token storage.
- [ ] Rebuild screens with React Native components.
- [ ] Add offline support or notifications only if later required.

**Acceptance:** PWA is installable; API contracts are documented and suitable for a future Android client.

## Phase 9 — Testing, Deployment, and Backup

- [x] Unit-test backend services and result calculations.
- [x] API-test authentication, roles, and assignment permissions.
- [ ] End-to-end test core web workflows.
- [ ] Test concurrent attendance/marks updates and submission locks.
- [ ] Configure production environment variables.
- [ ] Deploy Next.js frontend to Vercel.
- [ ] Validate whether Express can run on the selected Vercel deployment model; otherwise deploy it to a suitable Node.js host.
- [ ] Host PostgreSQL separately and restrict network access.
- [ ] Configure HTTPS and CORS.
- [ ] Configure automated backups and test restoration.
- [ ] Add error logging and monitoring.

**Final acceptance:** The deployed system supports agreed school workflows, protects student data, generates correct results/PDFs, and has a tested backup/restore process.
