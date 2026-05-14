CREATE TABLE IF NOT EXISTS scheduler_status (
  scheduler_id TEXT PRIMARY KEY,
  running BOOLEAN NOT NULL DEFAULT FALSE,
  poll_interval_seconds INTEGER NOT NULL,
  last_tick_at TIMESTAMPTZ,
  last_triggered_job_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
