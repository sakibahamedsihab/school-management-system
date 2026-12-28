# School Management System — Technical Architecture

## 1. Architecture Decision

Build one repository containing two separate applications:

- `frontend/`: Next.js App Router + TypeScript.
- `backend/`: Express.js + TypeScript REST API.

They are siblings under the repository root. They are not Next.js route handlers inside one application. Each has its own `package.json`, dependencies, environment configuration, and development process. A root `package.json` may coordinate them with npm Workspaces, but the folder layout remains `frontend/` and `backend/`.

Express is the single backend for the web application and the future Android application. Express owns authentication, authorization, validation, business rules, result calculation, PDF generation, and database access. Prisma ORM 7 accesses PostgreSQL from the backend only.

This is a modular monolith. Do not start with microservices.

## 2. System Diagram

```text
+-----------------------+
| Web Browser / PWA     |
+-----------+-----------+
            |
            | HTTPS REST/JSON
            v
+-----------------------+
| Next.js Frontend      |
| frontend/             |
+-----------+-----------+
            |
            | HTTPS REST/JSON
            v
+-------------------------------+
| Express.js API                |
| backend/                      |
| Auth / Authorization          |
| Academic / Students / Teachers|
| Attendance / Marks / Results  |
| Reports / PDF                 |
+---------------+---------------+
                |
                v
+-------------------------------+
| Prisma ORM 7 + PostgreSQL     |
+-------------------------------+

Future Android App (React Native + Expo)
              |
              +------ HTTPS REST/JSON ------> Same Express API
```

Neither the browser nor the Android application connects directly to PostgreSQL. Database credentials stay on the backend.

## 3. Technology Responsibilities

| Technology | Responsibility |
|---|---|
| Next.js App Router | Web routes, layouts, components, browser UI, PWA integration |
| TypeScript | Static typing in frontend and backend |
| Tailwind CSS | Responsive styling |
| Express.js | REST API, authentication, authorization, business logic |
| Zod | Request and environment validation |
| Prisma ORM 7 | Database schema, migrations, and queries |
| `pg` + `@prisma/adapter-pg` | PostgreSQL connectivity for Prisma 7 |
| PostgreSQL | Relational data storage |
| JWT | Authentication token format and validation |
| Playwright/Puppeteer | HTML-to-PDF report generation |
| React Native + Expo | Future Android client |

## 4. Repository Structure

```text
school-management-system/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── config/
│   │   ├── lib/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── academic/
│   │   │   ├── students/
│   │   │   ├── teachers/
│   │   │   ├── assignments/
│   │   │   ├── attendance/
│   │   │   ├── exams/
│   │   │   ├── marks/
│   │   │   ├── results/
│   │   │   └── reports/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── package.json
│   ├── .env.example
│   └── tsconfig.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── students/
│   │   │   ├── teachers/
│   │   │   ├── attendance/
│   │   │   ├── exams/
│   │   │   ├── marks/
│   │   │   └── results/
│   │   └── lib/
│   ├── package.json
│   ├── .env.example
│   └── tsconfig.json
├── docs/
│   ├── plan.md
│   ├── architecture.md
│   ├── task.md
│   └── database-setup.md
├── package.json
├── .gitignore
└── README.md
```

Do not add an `apps/` parent directory, `packages/shared/`, or tool-specific folders to the required structure. A root npm Workspaces configuration may coordinate `backend` and `frontend` without changing their locations.

## 5. Backend Module Pattern

A backend feature module may contain:

- `*.routes.ts` — route definitions.
- `*.controller.ts` — HTTP request/response handling.
- `*.service.ts` — business logic and database orchestration.
- `*.schema.ts` — Zod validation schemas.

Request flow:

```text
HTTP Request
  -> Express Route
  -> Authentication Middleware
  -> Role / Assignment Authorization
  -> Zod Validation
  -> Controller
  -> Service
  -> Prisma Client
  -> PostgreSQL
```

Keep grade calculations, attendance edit-window checks, mark submission locks, and other business rules in services rather than scattering them through controllers.

## 6. Conceptual Database Model

This is a planning model, not the final Prisma schema.

### Identity and access

- `User`: login identity, password hash, account status, timestamps.
- `Role`: `ADMIN`, `TEACHER`.
- `UserRole`: user-to-role relationship if the role model is kept extensible.
- `Teacher`: teacher profile linked to a user.
- A teacher may have multiple class-teacher and subject-teacher assignments. These assignments are not mutually exclusive.

A separate `SUPER_ADMIN` role is not required for the single-school first release. It would normally support system-level management across multiple schools.

### Academic structure

- `AcademicYear`: January–December academic year.
- `SchoolClass`: Play, Nursery, Class 1 through Class 10.
- `Subject`: configured per class; do not hard-code a fixed subject count.
- `Student`: student profile.
- `Enrollment`: student membership in a class for an academic year.
- `ClassTeacherAssignment`: teacher assigned to a class/year.
- `SubjectTeacherAssignment`: teacher assigned to a subject/class/year.

There are no sections in the current school setup. Keep historical enrollments so promotion to a new class/year does not overwrite previous records. A section model should not be introduced unless the school later requires sections.

### Attendance

`Attendance` fields conceptually include enrollment, date, status, createdBy, updatedBy, submittedAt, and audit timestamps.

- Status enum: `PRESENT`, `ABSENT`.
- Unique constraint: `(enrollmentId, date)`.
- One daily attendance session is submitted for the class roster.
- The assigned class teacher may edit the submitted attendance until 30 minutes after submission. Enforce the deadline in the backend, not only in the UI.
- Any exceptional Admin correction after the deadline must be authorized and audited.

### Exams and marks

Use an `Exam` record for each of the six assessments in an academic year, and an `Assessment` (or equivalent exam-subject record) for each subject within that exam.

| Assessment | Maximum marks per subject |
|---|---:|
| Tutorial 1 | 25 |
| Tutorial 2 | 25 |
| Half-Yearly | 100 |
| Tutorial 3 | 25 |
| Tutorial 4 | 25 |
| Yearly | 100 |

`Mark` links an assessment to an enrollment and stores obtained marks, entry/submission status, enteredBy, timestamps, and audit information. Unique constraint: `(assessmentId, enrollmentId)`.

The total maximum for one examination is computed as `subjectCount × perSubjectMaximum`. For six subjects, a tutorial maximum is 150 and a Half-Yearly/Yearly maximum is 600. Never hard-code six subjects or these aggregate values.

Marks entry is a whole-class workflow. A subject teacher can enter marks only for the assigned subject and assessment. On submission, the teacher's marks become locked. Admin can make an authorized correction with an audit record (actor, timestamp, previous/new value, reason). Missing marks must be distinct from zero.

### Results

The current calculation requirement is simple addition, not weighted assessment percentages:

- Subject total = Tutorial 1 + Tutorial 2 + Half-Yearly + Tutorial 3 + Tutorial 4 + Yearly.
- Maximum per subject across all assessments = 300.
- Overall obtained marks = sum of subject totals.
- Overall maximum = `subjectCount × 300`.

Use a configurable grading policy model or clearly isolated service so the Bangladesh grading scale and class-specific rules can be applied without rewriting mark storage. The exact grading bands, grade-point rules, fail handling in overall GPA/status, and rounding are pending school-policy confirmation. A failed subject must not prevent a result from being generated; show available marks and grades and the applicable fail indicator.

Store `PublishedResult` or a result snapshot/version so a published report card remains reproducible even if source marks or grading settings are later corrected.

### Reports

Generate an individual student's English report card containing all six assessments. The final visual layout and full field list are not yet finalized. Class merit is required, but its exact ranking formula and tie policy must be confirmed. The proposed basis is total marks across all subjects and all six assessments; do not publish merit ranks until approved.

## 7. API Design

Use versioned REST endpoints under `/api/v1`.

| Module | Example endpoints |
|---|---|
| Health | `GET /api/v1/health` |
| Authentication | `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` |
| Students | `GET/POST /api/v1/students`, `GET/PATCH /api/v1/students/:id` |
| Academic | `/api/v1/academic-years`, `/classes`, `/subjects`, `/enrollments` |
| Assignments | `/api/v1/assignments/class-teachers`, `/subject-teachers` |
| Attendance | `GET/POST /api/v1/attendance`, `PATCH /api/v1/attendance/:id` |
| Exams | `/api/v1/exams`, `/api/v1/assessments` |
| Marks | `GET/PUT /api/v1/assessments/:id/marks`, submit endpoint for a class marks batch |
| Results | `/api/v1/results`, result calculation and publication endpoints |
| Reports | `GET /api/v1/students/:id/report-card.pdf` |

These endpoint names are illustrative. Finalize request/response contracts before implementation. Use consistent error responses and pagination.

## 8. Authentication and Authorization

JWT is the confirmed authentication approach. Use a secure lifecycle rather than a long-lived access token:

- Short-lived access JWT.
- Refresh token rotation and revocation on logout/password reset.
- Store refresh-token hashes or otherwise protect server-side refresh state.
- Avoid storing long-lived tokens in browser local storage.
- Choose a web/PWA-safe delivery method (prefer secure, HttpOnly, Secure cookies where deployment and CSRF protections are configured correctly).
- The future Android app should use platform-secure token storage and call the same Express endpoints.

Authorization rules:

- Admin can manage school-wide records.
- A class teacher can read and submit attendance only for the class/year assignment currently assigned to them.
- A subject teacher can access marks only for the assigned class/subject/assessment.
- A teacher can hold multiple assignments and may have both class-teacher and subject-teacher responsibilities.
- Admin mark corrections after teacher submission require explicit permission and audit logging.
- Check permissions in Express for every protected operation. Never trust role, teacher ID, class ID, or subject ID supplied by the client without validating against the authenticated user and database assignments.

## 9. Web, PWA, and Android Strategy

### Web first

Build login, dashboards, admin setup, assigned-class attendance, assigned-subject marks entry, result viewing, and individual PDF report downloads.

### PWA in the first release

- Add a web app manifest and app icons.
- Use a maintained Next.js-compatible service-worker approach.
- Test installability and update behavior.
- Use safe caching rules. Do not cache private student records or authenticated API responses casually.
- Offline attendance/marks entry is not currently required. Do not implement offline writes unless separately approved.

### Android later

Build a React Native + Expo Android app after the web/API MVP is stable. Reuse the Express API, authentication services, database, and API contracts. Rebuild the UI with React Native components; Next.js UI components are not directly reusable as native screens.

## 10. PDF Generation

Generate PDFs on the backend or a controlled report service using HTML templates and print CSS. Authorize the user before generating/downloading. Use the correct published result snapshot. Test page size, margins, page breaks, long names, school branding, and font rendering. The report card language is English; Bengali font support is not a first-release requirement unless later requested.

## 11. Deployment

Vercel is the preferred deployment platform. Deploy the Next.js frontend to Vercel. Treat Express as a separately deployed backend application even though it lives in the same repository. Validate whether the selected Vercel serverless/Express approach supports the API's requirements; otherwise use a dedicated Node.js hosting provider for Express. Host PostgreSQL separately with a managed provider. Configure production secrets, HTTPS, CORS, database network restrictions, backups, logs, and monitoring.
