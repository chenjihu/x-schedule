<p align="center">
  <img src="apps/web/public/x-schedule-logo.png" alt="X-Schedule" width="320" />
</p>

# X-Schedule

Commercial-style online job scheduling platform built with React, Node.js, TypeScript, and PostgreSQL.

X-Schedule focuses on four operational domains:

- job orchestration
- permission-aware access control
- execution observability
- governance and auditability

## Highlights

- React + Vite admin console with dedicated workspaces for `Overview`, `Jobs`, `Runs`, `Access`, and `Audit`
- Node.js + Express API with TypeScript domain services
- PostgreSQL persistence for durable environments
- in-memory store fallback for local development and temporary testing
- standalone scheduler worker for recurring and due-job dispatch
- shell jobs and HTTP jobs with timeout and retry controls
- manual, one-time, recurring, and dependency-driven schedules
- per-user scoped visibility and scoped edit permissions
- run history, run log inspection, pause/resume, cancel, and trigger operations
- audit logs for authentication, job mutation, run actions, and user/permission changes

## Product Scope

### Users and permissions

Each user carries a permission model that supports:

- whether the user can create jobs
- whether the user can delete jobs
- whether the user can view all jobs or only selected jobs
- whether the user can edit all jobs or only selected jobs

This allows the platform to express operators, scoped editors, read-only auditors, and global administrators.

### Jobs

Each job includes:

- name, description, owner, and group
- schedule definition
- execution definition
- dependency links
- runtime state and run history

Supported schedule kinds:

- `manual`
- `one_time`
- `recurring`
- `dependency`

Supported execution kinds:

- `shell`
- `http`

HTTP jobs support:

- `GET`, `POST`, `PUT`, `DELETE`
- request headers
- request body
- timeout
- retry count

## Monorepo Layout

- `apps/web`: React admin console
- `apps/server`: REST API, scheduler services, migrations, and worker
- `packages/shared`: shared domain types and contracts
- `docs/architecture.md`: architecture and product notes

## Current UI Shape

The current web console is organized around dedicated workspaces instead of a single crowded page:

- `Overview`: operational summary, watchlist, live queue, and selected job detail
- `Jobs`: job inventory plus a separate dedicated editor workspace for create and edit flows
- `Runs`: execution history and detailed run log inspection
- `Access`: user access matrix and permission editing
- `Audit`: audit list plus structured detail drill-down

## Tech Stack

- Frontend: React 18 + Vite + TypeScript
- Backend: Node.js + Express + TypeScript
- Shared package: `@scheduler/shared`
- Database: PostgreSQL
- Local development fallback: in-memory repository

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Start the API

By default, the server uses the in-memory store from `.env.example`.

```bash
npm run dev:server
```

Default server address:

- `http://127.0.0.1:4000`

### 3. Start the scheduler worker

```bash
npm run dev:worker
```

### 4. Start the web app

```bash
npm run dev:web
```

Default web address:

- [http://localhost:5173](http://localhost:5173)

### 5. Sign in with development users

- `admin` / `admin123`
- `ops` / `ops123`
- `auditor` / `audit123`

## PostgreSQL Mode

### 1. Start PostgreSQL

```bash
docker compose up -d
```

### 2. Create a local environment file

```bash
cp .env.example .env
```

### 3. Switch storage to PostgreSQL

Set the following values in `.env`:

```env
HOST=127.0.0.1
PORT=4000
STORE_DRIVER=postgres
DATABASE_URL=postgres://scheduler:scheduler@localhost:5432/scheduler
ENABLE_SHELL_EXECUTION=false
AUTH_SECRET=dev-only-secret-change-me
AUTH_TOKEN_TTL_HOURS=12
SCHEDULER_POLL_SECONDS=15
RUN_EMBEDDED_SCHEDULER=false
```

### 4. Apply migrations

```bash
npm run migrate
```

Useful database commands:

```bash
npm run migrate:status
npm run migrate:rollback -- 1
npm run db:init
```

## Scripts

Root workspace scripts:

```bash
npm run dev:web
npm run dev:server
npm run dev:worker
npm run migrate
npm run migrate:status
npm run migrate:rollback -- 1
npm run db:init
npm run build
npm run typecheck
```

## Runtime Notes

- Shell execution is disabled by default for local safety.
- Set `ENABLE_SHELL_EXECUTION=true` only when you explicitly want the backend to run shell payloads.
- The recommended production topology is separate `web`, `api`, and `worker` processes.
- Versioned PostgreSQL migrations live in [`apps/server/sql/migrations`](apps/server/sql/migrations).
- `npm run migrate:status` shows which migration files are already applied.
- `npm run migrate:rollback -- 1` rolls back the most recent applied migration when a matching `.down.sql` file exists.
- `npm run db:init` applies migrations and seeds initial PostgreSQL data.

## Architecture

High-level architecture notes are documented in [`docs/architecture.md`](docs/architecture.md).

## Status

This repository already includes:

- working API and scheduler foundations
- permission-aware job management
- audit and run observability
- PostgreSQL migrations
- a commercial-style admin UI that is actively being refined
