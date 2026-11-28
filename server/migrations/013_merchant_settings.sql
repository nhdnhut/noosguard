-- Phase 6d: protection presets, allow/block lists, notification channels,
-- payment-provider connectors (dispute outcomes become labels).
CREATE TABLE tenant_protection (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  preset TEXT NOT NULL DEFAULT 'balanced' CHECK (preset IN ('cautious','balanced','relaxed','custom')),
  hold_above_cents BIGINT,
  hold_new_device_minutes INT,
  auto_after_hours INT,
  auto_action TEXT CHECK (auto_action IN ('release','reject')),
  fail_mode TEXT NOT NULL DEFAULT 'open' CHECK (fail_mode IN ('open','closed')),
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, livemode)
);

CREATE TABLE tenant_lists (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  list TEXT NOT NULL CHECK (list IN ('allow','block')),
  kind TEXT NOT NULL CHECK (kind IN ('customer','email_domain','bin','card_country')),
  value TEXT NOT NULL,
  note TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, livemode, kind, value)
);

CREATE TABLE notification_channels (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('telegram','email')),
  target TEXT NOT NULL,
  secret_enc TEXT,
  events TEXT[] NOT NULL DEFAULT '{session.held}',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_ok_at TIMESTAMPTZ,
  last_error TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX notification_channels_tenant ON notification_channels (tenant_id);

CREATE TABLE payment_connectors (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('stripe','paypal')),
  token TEXT NOT NULL UNIQUE,
  config_enc TEXT NOT NULL,
  events_received INT NOT NULL DEFAULT 0,
  labels_applied INT NOT NULL DEFAULT 0,
  last_event_at TIMESTAMPTZ,
  last_error TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, livemode, provider)
);

ALTER TABLE tx_sessions ADD COLUMN customer_email_domain TEXT;
ALTER TABLE tx_sessions ADD COLUMN card_country TEXT;
CREATE INDEX tx_sessions_payment_ref ON tx_sessions (tenant_id, livemode, payment_ref);
