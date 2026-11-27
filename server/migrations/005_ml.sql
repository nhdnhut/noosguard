-- NoosAI training loop: point-in-time features, labels from people and
-- outcomes, a model registry with shadow mode and maker-checker promotion,
-- and automation playbooks.

-- Features captured when the session is created (never recomputed later, so
-- training sees exactly what the model would have seen). Scores from the
-- champion and any shadow models are stored alongside.
CREATE TABLE tx_features (
  session_id UUID PRIMARY KEY REFERENCES tx_sessions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  features JSONB NOT NULL,
  scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX tx_features_tenant ON tx_features (tenant_id, livemode, created_at DESC);

-- One label per (session, source). Resolution priority lives in code.
CREATE TABLE ai_labels (
  session_id UUID NOT NULL REFERENCES tx_sessions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL CHECK (source IN ('analyst','review','customer','issuer','lab')),
  label TEXT NOT NULL CHECK (label IN ('fraud','legit')),
  actor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, source)
);
CREATE INDEX ai_labels_tenant ON ai_labels (tenant_id, livemode, created_at DESC);

CREATE TABLE ai_models (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  kind TEXT NOT NULL DEFAULT 'txn',
  version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CANDIDATE' CHECK (status IN ('CANDIDATE','SHADOW','CHAMPION','RETIRED','REJECTED')),
  params JSONB NOT NULL,
  metrics JSONB NOT NULL,
  training JSONB NOT NULL,
  trained_by TEXT NOT NULL,
  trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  promotion_requested_by UUID,
  promotion_requested_label TEXT,
  promotion_requested_at TIMESTAMPTZ,
  promoted_by_label TEXT,
  promoted_at TIMESTAMPTZ,
  retired_at TIMESTAMPTZ,
  note TEXT
);
CREATE INDEX ai_models_tenant ON ai_models (tenant_id, livemode, trained_at DESC);
CREATE UNIQUE INDEX ai_models_one_champion ON ai_models (tenant_id, livemode, kind) WHERE status = 'CHAMPION';

CREATE TABLE ai_playbooks (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  key TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, livemode, key)
);

CREATE TABLE ai_playbook_runs (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  key TEXT NOT NULL,
  target TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_playbook_runs_tenant ON ai_playbook_runs (tenant_id, livemode, created_at DESC);

-- Why NoosPulse challenged a session (so a playbook can tell BIN velocity from device rules).
ALTER TABLE tx_sessions ADD COLUMN pulse_reasons JSONB NOT NULL DEFAULT '[]'::jsonb;
-- Issuer response code on payment outcomes (e.g. 43 = stolen card).
ALTER TABLE payment_events ADD COLUMN decline_code TEXT;
-- Device blocks may expire (playbook blocks are temporary).
ALTER TABLE blocked_devices ADD COLUMN expires_at TIMESTAMPTZ;
