# School Management System — Project Plan

## 1. Project Overview

Build a secure School Management System for one school. The first release will be a responsive web application used by school administrators and teachers. Students and parents will not have login accounts in the initial scope.

The system will manage:

1. Academic years, classes, subjects, students, and teachers.
2. Teacher accounts and class/subject assignments.
3. Daily class attendance.
4. Marks for four tutorial examinations, one half-yearly examination, and one yearly examination.
5. Automatic subject-wise and overall result calculation.
6. Individual student report-card PDF generation.
7. Attendance summaries and reports.

The web application must be installable and usable as a Progressive Web App (PWA). A future Android application built with React Native and Expo should reuse the same Express API. Native mobile development is not part of the first release.

## 2. Confirmed School Requirements

### 2.1 School and academic structure

- The application is for one school, not a multi-school SaaS platform.
- Classes: Play, Nursery, and Class 1 through Class 10.
- There are no sections in the current school setup.
- The academic year runs from January to December.
- Student promotion between academic years must be supported.
- Previous enrollment, attendance, marks, and results must remain available as historical records after promotion.
- Subjects are configurable by class. The number of subjects must not be hard-coded. For example, a class may have Bangla, English, Mathematics, Social Science, Science, and Religion.

### 2.2 Users and permissions

Initial account types:

- **Admin:** Created/managed as the school's administrator account. Admin creates teacher accounts and manages school-wide data and settings.
- **Teacher:** Each teacher has an individual account. A teacher may hold multiple assignments and may act as a class teacher for one class and a subject teacher for one or more class/subject combinations.

No separate Super Admin account is required for the single-school first release. A Super Admin would normally manage multiple schools or system-wide tenants, which is outside this project's scope.

Permission rules:

- A class teacher may take attendance only for the class assigned to them.
- A subject teacher may enter marks only for the assigned subject/class and assessment.
- A teacher must not gain access merely by changing an ID in an API request.
- Admin can manage school-wide academic records and teacher assignments.
- Admin mark-edit override after a teacher submits marks is the intended rule; every override must be audited. Class teachers do not receive mark-edit permission merely because they are class teachers.
- A teacher may have more than one role/assignment. Role and assignment checks must be independent and explicit.

### 2.3 Attendance

- Attendance is taken once per day for the whole class, not separately for each subject or period.
- Attendance statuses: `PRESENT` and `ABSENT` only.
- The assigned class teacher submits attendance for the full class roster.
- The class teacher may edit a submitted attendance record for up to 30 minutes after submission. After that window, the record is locked for the teacher. Any exceptional admin correction should be permission-controlled and audited.
- Reports must include daily, monthly, and yearly summaries, as well as an individual student's attendance percentage/history.
- Enforce one attendance record per student enrollment per date.

### 2.4 Examinations and marks

Each academic year has six assessments in this order:

1. Tutorial 1
2. Tutorial 2
3. Half-Yearly
4. Tutorial 3
5. Tutorial 4
6. Yearly

Maximum marks are defined **per subject**, not per complete examination:

| Assessment | Maximum marks per subject |
|---|---:|
| Tutorial 1 | 25 |
| Tutorial 2 | 25 |
| Half-Yearly | 100 |
| Tutorial 3 | 25 |
| Tutorial 4 | 25 |
| Yearly | 100 |

The maximum total for an examination is calculated dynamically:

`number of subjects in the student's class × maximum marks per subject`.

For example, if a class has six subjects, each tutorial examination has a maximum total of `6 × 25 = 150`, while Half-Yearly and Yearly each have a maximum total of `6 × 100 = 600`.

The maximum across all six assessments for one subject is 300. If the student has six subjects, the maximum combined score across all assessments and subjects is 1,800. These totals must be calculated from the configured subject list; do not hard-code six subjects or 1,800 marks.

- All subjects use the same assessment sequence and per-subject maximums in the initial rules.
- Subject teachers enter marks for the entire class roster in one marks-entry workflow.
- Marks must be validated so they cannot be negative or exceed the configured maximum for that subject/assessment.
- A teacher submits the marks entry; submitted marks become locked for that teacher.
- Admin may make an authorized correction after submission. Store who changed the marks, when, and the reason.
- The system must track missing/unentered marks separately from a genuine zero. Do not silently treat missing marks as zero.

### 2.5 Result calculation

- Final marks are calculated by adding the six assessment marks together. No assessment weighting is currently requested.
- Calculate the total separately for each subject (maximum 300 per subject).
- Calculate the student's overall obtained marks by adding the subject totals.
- Calculate the overall maximum dynamically from the number of enrolled subjects.
- Apply the Bangladesh Education Board grading scale as the requested grading basis. The exact grade-boundary implementation, treatment of a subject fail in the overall GPA/status, rounding, and class-level exceptions must be confirmed against the school's applicable policy before results are published. Do not silently invent these rules.
- A student who fails one or more subjects must still receive a generated result showing the available marks and grades. The system must not suppress the whole result because of a fail. Display an overall fail/status indicator if the approved policy requires it.
- There is no optional/fourth subject in the current requirement.
- Preserve a result snapshot/version when a result is published so later changes do not silently rewrite an already issued report card.

### 2.6 Report card and merit

- One individual report card should show all six assessments: Tutorial 1, Tutorial 2, Half-Yearly, Tutorial 3, Tutorial 4, and Yearly.
- The report card is in English.
- Individual student PDF generation/download is required.
- The exact visual design and complete set of report-card fields will be finalized later. Do not block the core marks/result model on the final design.
- Class merit position is required. The precise ranking formula and tie-handling rule remain to be confirmed. A reasonable proposed basis is total obtained marks across all subjects and all six assessments, but this must be approved before publication.

## 3. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Web frontend | Next.js App Router + TypeScript | Responsive web interface |
| Styling | Tailwind CSS | Responsive styling |
| UI components | shadcn/ui (optional) | Accessible reusable components |
| Backend | Node.js + Express.js + TypeScript | Separate REST API and business logic |
| ORM | Prisma ORM 7 | Database schema, queries, and migrations |
| Database | PostgreSQL | Relational data storage |
| PostgreSQL driver | `pg` + `@prisma/adapter-pg` | Prisma 7 database connectivity |
| Validation | Zod | API and environment validation |
| Authentication | JWT | Authentication for web and future Android client |
| PDF | Playwright or Puppeteer | Generate individual report-card PDFs |
| PWA | Next.js-compatible manifest/service-worker solution | Installable web application |
| Testing | Vitest/Jest + Supertest; Playwright for web E2E | Automated tests |
| Future mobile | React Native + Expo + TypeScript | Android application using the same API |

### Why separate Next.js and Express?

Next.js owns the web interface. Express owns authentication, authorization, validation, business rules, and database access. The frontend calls Express over HTTP/JSON. Do not implement the main backend or core business logic in Next.js Route Handlers.

### JWT implementation note

JWT is the confirmed authentication approach. Before implementation, choose a secure token lifecycle: short-lived access tokens, refresh-token rotation/revocation, and safe storage appropriate to each client. Do not store long-lived sensitive tokens in browser local storage. The web/PWA and future Android client may use different secure token-delivery/storage mechanisms while sharing the same Express authentication service.

## 4. Repository Structure

Use one repository (monorepo) with separate frontend and backend applications directly under the root. Do not add an `apps/` parent folder, `packages/shared/`, or tool-specific folders as part of the required structure.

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

`backend` and `frontend` each have their own `package.json` and run as separate applications. A root `package.json` may use npm Workspaces to provide convenient root commands while preserving this folder layout. Do not create `apps/web`, `apps/api`, or a shared package unless a later requirement justifies it.

## 5. Deployment Direction

Vercel is the preferred deployment platform. The Next.js frontend is a natural Vercel deployment. The Express backend is a separate application and needs its own deployment configuration; verify whether the selected Vercel Express/serverless deployment model fits the API's runtime needs before committing to it. If not, deploy the API on a suitable Node.js host while keeping the frontend on Vercel. PostgreSQL must be hosted separately by a managed PostgreSQL provider. Do not assume that deploying the frontend to Vercel also hosts the database or a continuously running Express server.

## 6. MVP Scope

Include:

- Admin and teacher authentication.
- Teacher account creation and role/assignment management.
- Academic-year, class, subject, student, and teacher management.
- Promotion with historical enrollment preservation.
- Daily attendance and attendance reports.
- Six assessment types and whole-class marks entry.
- Submission locking and audited Admin corrections.
- Subject-wise and overall result calculation.
- Individual English report-card PDF.
- Class merit-position capability, after ranking policy is confirmed.
- Responsive Next.js web application and installable PWA.

Not included in the initial release:

- Student and parent login portals.
- Multi-school SaaS / Super Admin tenant management.
- Native Android app (future phase).
- iOS app.
- Fees, transport, library, hostel, and online payment modules.
- Offline attendance/marks editing unless separately approved.

## 7. Security and Quality

- Hash passwords with Argon2 or bcrypt.
- Keep secrets out of Git and frontend environment variables.
- Use HTTPS in production.
- Validate all API input on the server.
- Enforce authorization in Express, not only by hiding UI controls.
- Use database constraints and transactions for critical operations.
- Audit attendance edits, marks changes, and result publication.
- Back up the database and test restoration.
- Use pagination and indexes for large lists.
- Do not cache private student information or authenticated API responses casually in the PWA service worker.

## 8. Open Decisions to Resolve Before Result Publication

1. Exact Bangladesh grading bands and grade-point mapping to use for each applicable class level.
2. Whether a subject fail changes the overall GPA, overall result status, or both (while still displaying the result).
3. Rounding rules for percentage/GPA.
4. Merit formula and tie handling.
5. Exact report-card layout and fields.
6. Exceptional Admin attendance correction policy after the teacher's 30-minute edit window.
7. Final JWT cookie/token arrangement for the web/PWA and future Android client.
8. Whether Express can be deployed on Vercel in the chosen architecture or needs a separate Node.js host.
