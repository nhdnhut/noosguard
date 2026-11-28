-- Phase 5: end-to-end test runs (executed by the e2e-runner container) and
-- synthetic uptime checks of the public addresses.
CREATE TABLE test_runs (
  id UUID PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','RUNNING','PASSED','FAILED','ERROR')),
  trigger TEXT NOT NULL DEFAULT 'manual' CHECK (trigger IN ('manual','schedule')),
  requested_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT
);
CREATE INDEX test_runs_created ON test_runs (created_at DESC);

CREATE TABLE uptime_checks (
  id BIGSERIAL PRIMARY KEY,
  target TEXT NOT NULL,
  url TEXT NOT NULL,
  ok BOOLEAN NOT NULL,
  status_code INT,
  ms INT,
  error TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX uptime_checks_target_time ON uptime_checks (target, checked_at DESC);
