-- Phase 12: custom roles, more staff roles, 2FA, sessions you can see and revoke.
CREATE TABLE tenant_roles (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  permissions TEXT[] NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, name)
);
ALTER TABLE tenant_members DROP CONSTRAINT IF EXISTS tenant_members_role_check;
ALTER TABLE tenant_members ADD CONSTRAINT tenant_members_role_check CHECK (role IN ('OWNER','ADMIN','ANALYST','APPROVER','VIEWER','CUSTOM'));
ALTER TABLE tenant_members ADD COLUMN custom_role_id UUID REFERENCES tenant_roles(id) ON DELETE RESTRICT;
ALTER TABLE tenant_members ADD CONSTRAINT tenant_members_custom_role CHECK ((role = 'CUSTOM') = (custom_role_id IS NOT NULL));

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('PLATFORM_ADMIN','FRAUD_ANALYST','MERCHANT_APPROVER','AUDITOR','SUPPORT','COMPLIANCE','MERCHANT'));

-- Two-factor authentication (TOTP, RFC 6238). The secret is encrypted; recovery
-- codes are stored only as hashes and each works once.
ALTER TABLE users ADD COLUMN totp_secret_enc TEXT;
ALTER TABLE users ADD COLUMN totp_enabled_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN recovery_codes TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN require_2fa BOOLEAN NOT NULL DEFAULT FALSE;

-- Sessions people can see and revoke, and a login history.
ALTER TABLE console_sessions ADD COLUMN id UUID;
ALTER TABLE console_sessions ADD COLUMN ip TEXT;
ALTER TABLE console_sessions ADD COLUMN user_agent TEXT;
ALTER TABLE console_sessions ADD COLUMN last_seen_at TIMESTAMPTZ;
ALTER TABLE console_sessions ADD COLUMN mfa BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE console_sessions SET id = gen_random_uuid() WHERE id IS NULL;
CREATE TABLE login_events (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  ok BOOLEAN NOT NULL,
  reason TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX login_events_user ON login_events (user_id, created_at DESC);
