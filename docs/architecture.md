# Job Schedule Manager Architecture

## 1. Product scope

This project is an online Job Schedule Manager with four core domains:

- User management
- Permission assignment
- Job orchestration
- Execution observability

## 2. Capability model

### User and permissions

Each user owns a permission set with:

- `canCreateJob`
- `canDeleteJob`
- `viewScope`: `all` or `selected`
- `editScope`: `all` or `selected`
- `visibleJobIds`
- `editableJobIds`

This lets the system express:

- users that can only view some jobs
- users that can edit only selected jobs
- users that can create but not delete jobs
- global admins that can manage every job

### Job model

Each job includes:

- basic metadata: name, description, owner, group
- schedule definition
- execution definition
- runtime status
- dependency links

### Supported schedule kinds

- `manual`
- `one_time`
- `recurring`
- `dependency`

### Supported execution kinds

- `shell`
- `http`

HTTP jobs support:

- `GET`, `POST`, `PUT`, `DELETE`
- request headers
- request body
- timeout
- retry count

## 3. Architecture

### Frontend

- React + TypeScript
- Vite for local development
- dashboard-oriented admin console
- fetch-based API access with mock fallback

Primary views:

- overview cards
- job inventory table
- job editor panel
- run history
- run log detail viewer
- user permission matrix

### Backend

- Node.js + TypeScript
- Express REST API
- service layer for permission checks, execution, dependency chaining
- HMAC token authentication with seeded development users
- pluggable repository layer
- standalone scheduler worker for automatic due-job dispatch

Current API groups:

- `/api/auth`
- `/api/audit-logs`
- `/api/jobs`
- `/api/job-runs`
- `/api/users`
- `/api/summary`

### Storage

- `MemoryStore` for local development and temporary testing
- `PostgresStore` for persistent environments

The storage boundary is the `DataStore` interface, so the rest of the application stays agnostic about where data is persisted.

## 4. Runtime flow

### Manual trigger

1. User requests `POST /api/jobs/:id/trigger`
2. Permission service verifies edit access
3. Run record is created
4. Executor runs shell or HTTP task
5. Run log entries are appended
6. Job status is refreshed
7. If successful, dependent jobs are checked and may be triggered automatically

### Automatic scheduler worker

1. Worker polls the repository on a fixed interval
2. Due `one_time` and `recurring` jobs are detected through `nextRunAt`
3. Matching jobs are executed with retry support
4. Recurring jobs get their next cron fire time computed immediately after completion
5. Successful upstream jobs trigger dependency-based jobs

### Dependency trigger

For `dependency` jobs, the system checks whether all upstream jobs have a latest successful run. When true, the dependent job can be executed automatically.

## 5. PostgreSQL schema notes

Important tables:

- `app_users`
- `jobs`
- `user_job_permissions`
- `job_dependencies`
- `job_runs`
- `job_run_logs`

The `jobs` table stores `schedule_payload` and `definition_payload` as `JSONB`. This keeps the schedule and execution model flexible without forcing a table redesign when new job kinds are introduced.

## 6. What is implemented now

Already scaffolded in code:

- monorepo layout
- shared domain types
- Express API
- login authentication
- permission model
- memory repository
- PostgreSQL repository
- SQL schema
- scheduler worker
- retry execution flow
- dependency-based downstream triggering
- pause/resume and run cancellation controls
- paginated/filterable job and run queries
- shell and HTTP execution abstraction
- React admin UI with login and create/edit forms
- run log inspection UI
- audit log capture and audit history UI
- field-level audit diff metadata for user/job changes
- field-aware audit rendering for before/after comparisons
- versioned PostgreSQL migrations

### Database operations

Supported commands:

- `npm run migrate`
- `npm run migrate:status`
- `npm run migrate:rollback -- 1`
- `npm run db:init`

This gives the project a clearer operational path for:

- checking migration drift
- rolling back the most recent schema changes through explicit `down` scripts
- initializing a fresh PostgreSQL environment
- keeping schema changes versioned instead of relying on one large bootstrap script

## 7. Recommended next steps

To move this from strong scaffold to production-ready scheduler:

1. Add exponential backoff and attempt-level persistence for retries.
2. Add pause windows, maintenance calendars, and per-job concurrency limits.
3. Add tests around permission rules, dependency orchestration, auth flows, cancellation, migrations, and repository adapters.
4. Add guarded rollback policies for destructive production migrations.
5. Add environment-specific audit retention and export policies.
