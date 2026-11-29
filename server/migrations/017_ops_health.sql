-- Phase 9c: operations health that people can trust.
-- Backups and restore checks are recorded by deploy/backup.sh and
-- deploy/restore-check.sh; alerts come from the uptime monitor and the edge
-- watchdog. Nothing here is estimated: a row exists only if the job ran.
CREATE TABLE ops_backups (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('backup','restore_check','offsite')),
  ok BOOLEAN NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ops_backups_recent ON ops_backups (kind, created_at DESC);

CREATE TABLE ops_alerts (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL,                 -- 'monitor', 'watchdog', 'backup'
  target TEXT NOT NULL,                 -- e.g. 'Dashboard', 'merch tunnel'
  state TEXT NOT NULL CHECK (state IN ('down','recovered','info')),
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivered TEXT,                       -- where it was sent ('telegram', 'email', NULL = only shown in /ops)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ops_alerts_recent ON ops_alerts (created_at DESC);
