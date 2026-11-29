-- Phase 9a: fraud cases. A case gathers the work on one held payment, one
-- dispute, one anomaly alert or one manual investigation: who owns it, by
-- when, what was found, and how it ended. Opening is idempotent per
-- (session, kind) and per anomaly alert.
CREATE TABLE cases (
  id UUID PRIMARY KEY,
  number BIGSERIAL UNIQUE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('HOLD','DISPUTE','ANOMALY','MANUAL')),
  session_id UUID REFERENCES tx_sessions(id) ON DELETE CASCADE,
  anomaly_id UUID REFERENCES anomaly_alerts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','INVESTIGATING','RESOLVED')),
  resolution TEXT CHECK (resolution IN ('approve','reject','fraud_confirmed','legit_confirmed','no_action','decided_elsewhere')),
  priority INT NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 100),
  assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
  due_at TIMESTAMPTZ NOT NULL,
  overdue_notified_at TIMESTAMPTZ,
  opened_by TEXT NOT NULL,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'RESOLVED') = (resolution IS NOT NULL))
);
CREATE UNIQUE INDEX cases_session_kind ON cases (session_id, kind) WHERE session_id IS NOT NULL;
CREATE UNIQUE INDEX cases_anomaly ON cases (anomaly_id) WHERE anomaly_id IS NOT NULL;
CREATE INDEX cases_queue ON cases (tenant_id, livemode, status, due_at);

-- The case timeline: notes, evidence (text, link or a small file), and
-- every change of status, owner or outcome.
CREATE TABLE case_events (
  id UUID PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('opened','note','evidence','status','assign','resolve','overdue','reopened')),
  body TEXT,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  file BYTEA,
  file_name TEXT,
  file_type TEXT,
  file_size INT CHECK (file_size IS NULL OR file_size <= 2097152),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX case_events_case ON case_events (case_id, created_at);
