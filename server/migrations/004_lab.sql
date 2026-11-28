-- Sandbox Lab: synthetic shoppers, virtual phones and cards, attack runs that
-- go through the real public APIs in Test mode. Plus a device block list
-- (operators block a bot's device; NoosPulse enforces it before authorization).

CREATE TABLE blocked_devices (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  device_ref TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, livemode, device_ref)
);

CREATE TABLE lab_datasets (
  tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'GENERATING' CHECK (status IN ('GENERATING','READY','FAILED')),
  seed INTEGER NOT NULL,
  card_count INTEGER NOT NULL,
  user_count INTEGER NOT NULL,
  noosid_count INTEGER NOT NULL DEFAULT 0,
  progress INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ready_at TIMESTAMPTZ
);

-- Synthetic cards. Like a real merchant integration, only BIN + last 4 + a
-- fingerprint are kept — full numbers exist only in memory while generating.
-- `condition` is what the simulated issuer answers (never visible to rules).
CREATE TABLE lab_cards (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  bin TEXT NOT NULL,
  last4 TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  brand TEXT NOT NULL,
  issuer TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('credit','debit')),
  exp_month INTEGER NOT NULL,
  exp_year INTEGER NOT NULL,
  condition TEXT NOT NULL CHECK (condition IN ('good','insufficient','stolen','expired')),
  owner_idx INTEGER,
  PRIMARY KEY (tenant_id, idx)
);
CREATE INDEX lab_cards_owner ON lab_cards (tenant_id, owner_idx);

-- Synthetic shoppers, each with a virtual phone: a P-256 device key (browser
-- NoosID path) and, for some, a NoosID account with a software passkey.
CREATE TABLE lab_users (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  city TEXT NOT NULL,
  customer_ref TEXT NOT NULL,
  device_ref TEXT NOT NULL,
  device_key_enc TEXT NOT NULL,
  noosid_user_id UUID REFERENCES noosid_users(id) ON DELETE SET NULL,
  authenticator_enc TEXT,
  PRIMARY KEY (tenant_id, idx)
);

CREATE TABLE lab_runs (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  scenario TEXT NOT NULL,
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'RUNNING' CHECK (status IN ('RUNNING','DONE','STOPPED','FAILED')),
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  artifacts JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT,
  api_key_id UUID,
  created_by TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX lab_runs_tenant ON lab_runs (tenant_id, started_at DESC);

CREATE TABLE lab_steps (
  run_id UUID NOT NULL REFERENCES lab_runs(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  layer TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (run_id, seq)
);
