-- Platform v2: self-serve businesses, memberships, sites, Test/Live mode,
-- card & bank registry, connection health.

-- Merchant users get their permissions from memberships, not a global role.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('PLATFORM_ADMIN','FRAUD_ANALYST','MERCHANT_APPROVER','AUDITOR','MERCHANT'));

ALTER TABLE tenants ADD COLUMN industry TEXT;
ALTER TABLE tenants ADD COLUMN website TEXT;
ALTER TABLE tenants ADD COLUMN country TEXT NOT NULL DEFAULT 'VN';
ALTER TABLE tenants ADD COLUMN plan TEXT NOT NULL DEFAULT 'starter';
ALTER TABLE tenants ADD COLUMN monthly_volume TEXT;
ALTER TABLE tenants ADD COLUMN onboarding JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE tenants ADD COLUMN modules JSONB NOT NULL DEFAULT '{"noosid": true, "pulse": true, "shield": true, "ai": true}'::jsonb;
ALTER TABLE tenants ADD COLUMN publishable_key_live TEXT;
CREATE UNIQUE INDEX tenants_publishable_live ON tenants (publishable_key_live) WHERE publishable_key_live IS NOT NULL;

CREATE TABLE tenant_members (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','ANALYST','APPROVER','VIEWER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, user_id)
);

-- Existing merchant approvers become APPROVER members of their tenant.
INSERT INTO tenant_members (tenant_id, user_id, role)
  SELECT tenant_id, id, 'APPROVER' FROM users WHERE role = 'MERCHANT_APPROVER' AND tenant_id IS NOT NULL;

CREATE TABLE sites (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'custom',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE api_keys ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE devices ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
DROP INDEX devices_one_active;
CREATE UNIQUE INDEX devices_one_active ON devices (tenant_id, livemode, customer_ref) WHERE status = 'ACTIVE';

ALTER TABLE tx_sessions ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tx_sessions ADD COLUMN card_brand TEXT;
ALTER TABLE tx_sessions ADD COLUMN card_issuer TEXT;
CREATE INDEX tx_sessions_mode ON tx_sessions (tenant_id, livemode, created_at DESC);

ALTER TABLE payment_events ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE payment_events ADD COLUMN card_last4 TEXT;
ALTER TABLE payment_events ADD COLUMN card_fingerprint TEXT;
ALTER TABLE payment_events ADD COLUMN customer_ref TEXT;
CREATE INDEX payment_events_mode ON payment_events (tenant_id, livemode, created_at DESC);

ALTER TABLE ai_windows ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE policy_proposals ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE shield_scripts ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE shield_scripts DROP CONSTRAINT shield_scripts_tenant_id_page_src_key;
CREATE UNIQUE INDEX shield_scripts_unique ON shield_scripts (tenant_id, livemode, page, src);
ALTER TABLE shield_alerts ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE pulse_attempts ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE webhook_deliveries ADD COLUMN livemode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE webhook_deliveries ADD COLUMN duration_ms INT;

-- Card registry: one row per card fingerprint seen by a tenant (never a PAN).
CREATE TABLE cards (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  fingerprint TEXT NOT NULL,
  bin TEXT NOT NULL,
  last4 TEXT NOT NULL,
  brand TEXT NOT NULL,
  issuer TEXT NOT NULL,
  issuer_country TEXT,
  status TEXT NOT NULL DEFAULT 'OK' CHECK (status IN ('OK','WATCH','BLOCKED')),
  status_reason TEXT,
  attempts INT NOT NULL DEFAULT 0,
  declines INT NOT NULL DEFAULT 0,
  first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, livemode, fingerprint)
);
CREATE INDEX cards_bin ON cards (tenant_id, livemode, bin);

CREATE TABLE card_customers (
  card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  customer_ref TEXT NOT NULL,
  first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (card_id, customer_ref)
);

-- Issuer directory (BIN → bank). Napas domestic BINs are public bank codes.
CREATE TABLE bin_directory (
  prefix TEXT PRIMARY KEY,
  brand TEXT NOT NULL,
  issuer TEXT NOT NULL,
  country TEXT NOT NULL
);
INSERT INTO bin_directory (prefix, brand, issuer, country) VALUES
  ('970436','NAPAS','Vietcombank','VN'),
  ('970407','NAPAS','Techcombank','VN'),
  ('970415','NAPAS','VietinBank','VN'),
  ('970418','NAPAS','BIDV','VN'),
  ('970405','NAPAS','Agribank','VN'),
  ('970422','NAPAS','MB Bank','VN'),
  ('970416','NAPAS','ACB','VN'),
  ('970432','NAPAS','VPBank','VN'),
  ('970423','NAPAS','TPBank','VN'),
  ('970403','NAPAS','Sacombank','VN'),
  ('970441','NAPAS','VIB','VN'),
  ('970443','NAPAS','SHB','VN'),
  ('970431','NAPAS','Eximbank','VN'),
  ('970448','NAPAS','OCB','VN'),
  ('970437','NAPAS','HDBank','VN'),
  ('970426','NAPAS','MSB','VN'),
  ('970429','NAPAS','SCB','VN'),
  ('970454','NAPAS','Viet Capital Bank','VN'),
  ('970400','NAPAS','Saigonbank','VN'),
  ('970424','NAPAS','Shinhan Bank VN','VN'),
  ('424242','VISA','Visa test range','ZZ'),
  ('400000','VISA','Visa test range','ZZ'),
  ('555544','MASTERCARD','Mastercard test range','ZZ'),
  ('510510','MASTERCARD','Mastercard test range','ZZ');
