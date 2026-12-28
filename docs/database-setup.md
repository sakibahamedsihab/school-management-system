# Database Setup Guide (PostgreSQL)

## 1. Install PostgreSQL

Install PostgreSQL (version 16 or newer recommended) and pgAdmin on your machine, or use a managed PostgreSQL instance.

## 2. Create the Database

In pgAdmin or `psql`:

```sql
CREATE DATABASE school_management;
```

## 3. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and update `DATABASE_URL`:

```env
DATABASE_URL="postgresql://<username>:<password>@localhost:5432/school_management?schema=public"
```

Never commit `backend/.env` to Git. Keep database credentials only on the backend.

## 4. Verify Connection (after Prisma setup)

From `backend/`:

```powershell
npx prisma validate
```
