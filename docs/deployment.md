# Deployment, Security, and Backup Guide

## 1. Architecture Summary

- **Frontend (`frontend/`):** Next.js App Router — deploy on **Vercel** with root directory set to `frontend`.
- **Backend (`backend/`):** Express.js + TypeScript REST API — deploy as a **separate** Node.js service (verify Vercel serverless/Express compatibility for cookies, rate limiting, and optional headless Chromium PDF before choosing Vercel; otherwise use a dedicated Node.js host such as Railway, Render, or a VPS).
- **Database:** Managed **PostgreSQL** instance (restrict network access and require TLS).

## 2. Environment Variables

### Frontend (Vercel)

```env
NEXT_PUBLIC_API_BASE_URL=https://api.your-school-domain.com/api/v1
```

### Backend (Node.js Host)

```env
NODE_ENV=production
PORT=5000
CORS_ORIGIN=https://your-school-domain.com
DATABASE_URL="postgresql://<user>:<password>@<host>:5432/school_management?sslmode=require"
JWT_ACCESS_SECRET="<generate-at-least-32-random-bytes>"
JWT_REFRESH_SECRET="<generate-at-least-32-random-bytes>"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
```

> Never reuse dev secrets (`dev-only-...` / `replace-with-...`); `backend/src/config/env.ts` refuses to start in production with placeholder JWT secrets.

## 3. Production Database Migration

```bash
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm start
```

Do **not** run `prisma migrate dev` in production.

## 4. Security Checklist

- Serve both frontend and backend over **HTTPS** so HttpOnly `Secure` cookies work safely.
- Set exact allowed origins in `CORS_ORIGIN` (no wildcard `*` when `credentials: true`).
- Change the default seeded Admin password immediately after first login (and do not run the demo teacher seed in production).
- Keep PostgreSQL credentials strictly on the backend.
- Monitor `/api/v1/health` and server error logs.

## 5. Automated Backups & Restore Drill

Schedule daily PostgreSQL backups:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="school_management_$(date +%Y%m%d).dump"
```

Test restoration periodically onto a staging database:

```bash
pg_restore --clean --if-exists --dbname="$STAGING_DATABASE_URL" school_management_YYYYMMDD.dump
```
