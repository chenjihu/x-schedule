CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  can_create_job BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete_job BOOLEAN NOT NULL DEFAULT FALSE,
  edit_scope TEXT NOT NULL CHECK (edit_scope IN ('all', 'selected')),
  view_scope TEXT NOT NULL CHECK (view_scope IN ('all', 'selected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  group_id TEXT REFERENCES job_groups(id) ON DELETE SET NULL,
  owner_user_id TEXT NOT NULL REFERENCES app_users(id),
  schedule_kind TEXT NOT NULL CHECK (schedule_kind IN ('manual', 'one_time', 'recurring', 'dependency')),
  schedule_payload JSONB NOT NULL,
  definition_kind TEXT NOT NULL CHECK (definition_kind IN ('shell', 'http')),
  definition_payload JSONB NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('idle', 'scheduled', 'running', 'success', 'failed', 'blocked', 'paused', 'cancelled')),
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  last_run_at TIMESTAMPTZ,
  next_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_job_permissions (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS job_dependencies (
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  depends_on_job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  PRIMARY KEY (job_id, depends_on_job_id)
);

CREATE TABLE IF NOT EXISTS job_runs (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'success', 'failed', 'cancelled')),
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('manual', 'schedule', 'dependency')),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  output_summary TEXT,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS job_run_logs (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES job_runs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  message TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES app_users(id) ON DELETE SET NULL,
  actor_username TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL CHECK (resource_type IN ('job', 'user', 'run', 'auth', 'scheduler')),
  resource_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scheduler_status (
  scheduler_id TEXT PRIMARY KEY,
  running BOOLEAN NOT NULL DEFAULT FALSE,
  poll_interval_seconds INTEGER NOT NULL,
  last_tick_at TIMESTAMPTZ,
  last_triggered_job_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_group_id ON jobs(group_id);
CREATE INDEX IF NOT EXISTS idx_job_runs_job_id ON job_runs(job_id);
CREATE INDEX IF NOT EXISTS idx_job_run_logs_run_id ON job_run_logs(run_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
