# REST API Contracts (`/api/v1`)

The Express backend serves both the Next.js Web/PWA client and the future React Native + Expo Android application.

## Authentication

- **Web/PWA:** send `client: "web"` (default) to receive HttpOnly cookies (`access_token`, `refresh_token`).
- **Android (future):** send `client: "mobile"` to receive `{ accessToken, refreshToken, refreshTokenExpiresAt }` in JSON and store them in platform-secure storage. Send `Authorization: Bearer <accessToken>` on protected requests.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | API and PostgreSQL connectivity status |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Login (`email`, `password`, `client`) |
| `POST` | `/api/v1/auth/refresh` | Public (refresh token) | Rotate refresh token and issue new access JWT |
| `POST` | `/api/v1/auth/logout` | Public | Revoke refresh token and clear cookies |
| `GET` | `/api/v1/auth/me` | Authenticated | Current user profile, roles, and teacher info |

## Academic Setup

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET/POST/PATCH` | `/api/v1/academic-years` (`/:id`) | Read: Auth, Write: Admin | January–December academic years |
| `GET/POST/PATCH` | `/api/v1/classes` (`/:id`) | Read: Auth, Write: Admin | School classes (no sections) |
| `GET/POST/PATCH` | `/api/v1/subjects` (`/:id`) | Read: Auth, Write: Admin | Configurable subjects per class |
| `GET/POST/PATCH` | `/api/v1/teachers` (`/:id`) | Read: Auth, Write: Admin | Teacher accounts & directory |
| `GET/POST/PATCH` | `/api/v1/assignments/class-teachers` (`/:id`) | Read: Auth, Write: Admin | Class teacher assignments |
| `GET/POST/PATCH` | `/api/v1/assignments/subject-teachers` (`/:id`) | Read: Auth, Write: Admin | Subject teacher assignments |
| `GET/POST/PATCH` | `/api/v1/students` (`/:id`) | Read: Auth, Write: Admin | Student profiles (search/pagination) |
| `GET/POST` | `/api/v1/enrollments` | Read: Auth, Write: Admin | Yearly class enrollments |
| `POST` | `/api/v1/enrollments/promote` | Admin | Promote student while preserving history |

## Attendance

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/attendance/roster` | Admin / Assigned Class Teacher | Roster for `schoolClassId`, `academicYearId`, `date` |
| `POST` | `/api/v1/attendance` | Admin / Assigned Class Teacher | Submit daily batch (`PRESENT` / `ABSENT`) |
| `PATCH` | `/api/v1/attendance/:id` | Admin / Assigned Class Teacher | Edit within 30-min window; post-deadline requires Admin + audit reason |
| `GET` | `/api/v1/attendance/reports/summary` | Admin / Assigned Class Teacher | Daily/monthly/yearly totals and percentages |
| `GET` | `/api/v1/attendance/reports/student/:enrollmentId` | Admin / Assigned Class Teacher | Individual student attendance history |

## Exams, Marks, Results & Reports

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/v1/exams/initialize` | Admin | Initialize 6 annual assessments and subject rows |
| `GET` | `/api/v1/exams` | Teacher / Admin | Exams with dynamic `totalMaxMarks` |
| `GET` | `/api/v1/assessments` | Teacher / Admin | Assigned assessments for user |
| `GET/PUT` | `/api/v1/assessments/:assessmentId/marks` | Admin / Assigned Subject Teacher | Load roster / save batch (`null` = missing vs `0`) |
| `POST` | `/api/v1/assessments/:assessmentId/marks/submit` | Admin / Assigned Subject Teacher | Submit and lock assessment marks |
| `PATCH` | `/api/v1/marks/:markId/override` | Admin (+ reason) | Audited post-submission override |
| `GET` | `/api/v1/results` | Teacher / Admin | List published result snapshots |
| `GET` | `/api/v1/results/preview/:enrollmentId` | Teacher / Admin | Live calculation preview |
| `POST` | `/api/v1/results/publish` | Admin | Publish immutable versioned result snapshot |
| `GET` | `/api/v1/reports/enrollments/:enrollmentId/report-card.html` | Admin / Assigned Class Teacher | Print-ready English report card |
| `GET` | `/api/v1/reports/enrollments/:enrollmentId/report-card.pdf` | Admin / Assigned Class Teacher | PDF endpoint (`501` until Playwright/Puppeteer installed) |
