# School Management System

A single-school management system with a separate Next.js App Router frontend and Express.js REST API backend.

## Repository Structure

```text
school-management-system/
├── backend/       # Express.js + TypeScript REST API (Prisma ORM 7 + PostgreSQL)
├── frontend/      # Next.js App Router + TypeScript + Tailwind CSS (PWA)
├── docs/          # Project plan, architecture, tasks, and database setup guide
├── package.json   # Root npm Workspaces coordinator
├── .gitignore
└── README.md
```

## Documentation

- [Project Plan](docs/plan.md)
- [Technical Architecture](docs/architecture.md)
- [Development Tasks](docs/task.md)
- [Database Setup](docs/database-setup.md)

## Getting Started

### 1. Environment Variables

Copy the example environment files:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

Update `backend/.env` with your PostgreSQL `DATABASE_URL` and JWT secrets.

### 2. Install Dependencies

From the repository root:

```powershell
npm install
```

Or independently inside `backend/` and `frontend/`.

### 3. Run Development Servers

Run both from the root:

```powershell
npm run dev:backend
npm run dev:frontend
```

Or independently:

- Backend API: `cd backend; npm run dev` (default `http://localhost:5000`)
- Frontend Web: `cd frontend; npm run dev` (default `http://localhost:3000`)

## Health Check

- `GET http://localhost:5000/api/v1/health`
