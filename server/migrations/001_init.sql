-- NoosGuard schema v1. Audit events live in their own table, never mixed with
-- application logs. Every merchant-scoped row carries tenant_id.

CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('PLATFORM_ADMIN','FRAUD_ANALYST','MERCHANT_APPROVER','AUDITOR')),
  tenant_id UUID,
  disabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

CREATE TABLE console_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'MERCHANT',
  status TEXT NOT NULL DEFAULT 'SANDBOX',
  publishable_key TEXT NOT NULL UNIQUE,
  webhook_url TEXT,
  webhook_secret_enc TEXT,
  allowed_origins TEXT[] NOT NULL DEFAULT '{}',
  pulse_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD CONSTRAINT users_tenant_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;

CREATE TABLE api_keys (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);

CREATE TABLE devices (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_ref TEXT NOT NULL,
  public_jwk JSONB NOT NULL,
  thumbprint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  user_agent TEXT,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unlinked_at TIMESTAMPTZ,
  last_signed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX devices_one_active ON devices (tenant_id, customer_ref) WHERE status = 'ACTIVE';

CREATE TABLE tx_sessions (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_ref TEXT NOT NULL,
  payment_ref TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  customer_ref TEXT NOT NULL,
  merchant_label TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'CREATED',
  action TEXT,
  verdict TEXT,
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  pulse_verdict TEXT,
  device_id UUID REFERENCES devices(id),
  card_bin TEXT,
  card_last4 TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ,
  review_status TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT
);
CREATE INDEX tx_sessions_tenant_created ON tx_sessions (tenant_id, created_at DESC);
CREATE UNIQUE INDEX tx_sessions_nonce ON tx_sessions (nonce);

CREATE TABLE idempotency_records (
  tenant_id UUID NOT NULL,
  op TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  status_code INT NOT NULL,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, op, key)
);

CREATE TABLE payment_events (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('approved','declined','gateway_error')),
  order_ref TEXT,
  device_ref TEXT,
  checkout_endpoint TEXT NOT NULL DEFAULT 'checkout',
  card_bin TEXT,
  signed BOOLEAN NOT NULL DEFAULT FALSE,
  amount_cents INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX payment_events_tenant_time ON payment_events (tenant_id, created_at DESC);

CREATE TABLE ai_windows (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  counts JSONB NOT NULL,
  prediction JSONB NOT NULL,
  predicted_class TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_windows_tenant_time ON ai_windows (tenant_id, window_end DESC);

CREATE TABLE policy_proposals (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  window_id UUID REFERENCES ai_windows(id),
  kind TEXT NOT NULL,
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  rationale TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  submitted_by UUID,
  submitted_at TIMESTAMPTZ,
  decided_by UUID,
  decided_at TIMESTAMPTZ,
  decision_note TEXT,
  active_from TIMESTAMPTZ,
  active_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX policy_proposals_tenant ON policy_proposals (tenant_id, created_at DESC);

CREATE TABLE shield_scripts (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  page TEXT NOT NULL,
  src TEXT NOT NULL,
  content_hash TEXT,
  integrity TEXT,
  status TEXT NOT NULL DEFAULT 'UNREVIEWED',
  justification TEXT,
  reviewed_by UUID,
  first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, page, src)
);

CREATE TABLE shield_alerts (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  page TEXT NOT NULL,
  kind TEXT NOT NULL,
  severity TEXT NOT NULL,
  detail JSONB NOT NULL,
  acknowledged_by UUID,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX shield_alerts_tenant_time ON shield_alerts (tenant_id, created_at DESC);

CREATE TABLE pulse_attempts (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  card_bin TEXT NOT NULL,
  card_fingerprint TEXT NOT NULL,
  device_ref TEXT NOT NULL,
  verdict TEXT NOT NULL,
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX pulse_attempts_device ON pulse_attempts (tenant_id, device_ref, created_at DESC);
CREATE INDEX pulse_attempts_bin ON pulse_attempts (tenant_id, card_bin, created_at DESC);

CREATE TABLE webhook_deliveries (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  attempts INT NOT NULL DEFAULT 0,
  last_status_code INT,
  last_error TEXT,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ
);
CREATE INDEX webhook_deliveries_pending ON webhook_deliveries (status, next_attempt_at);

CREATE TABLE audit_events (
  id UUID PRIMARY KEY,
  actor_id UUID,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  tenant_id UUID,
  target TEXT,
  detail JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX audit_events_time ON audit_events (created_at DESC);
