-- NoosID for people: consumer accounts protected by passkeys (WebAuthn), linked
-- to merchant customer accounts, approving payments with dynamic linking.

CREATE TABLE noosid_users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  -- Opaque WebAuthn user handle (base64url), never the email.
  webauthn_user_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ
);

-- Each passkey is one trusted authenticator: a phone, a laptop, or a hardware
-- security key (USB/NFC). Public keys only; private keys never leave the device.
CREATE TABLE noosid_credentials (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports JSONB NOT NULL DEFAULT '[]'::jsonb,
  device_type TEXT NOT NULL,
  backed_up BOOLEAN NOT NULL DEFAULT FALSE,
  kind TEXT NOT NULL DEFAULT 'platform' CHECK (kind IN ('platform','security_key','hybrid','virtual')),
  aaguid TEXT,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REVOKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX noosid_credentials_user ON noosid_credentials (user_id, status);

-- Single-use WebAuthn challenges (registration, sign-in, adding a passkey).
CREATE TABLE noosid_challenges (
  id UUID PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('register','login','add')),
  challenge TEXT NOT NULL,
  user_id UUID REFERENCES noosid_users(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);

CREATE TABLE noosid_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  -- A recovery session may only add a new passkey, nothing else.
  recovery BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Recovery without SMS OTP: one-time codes shown once at sign-up (hashed).
CREATE TABLE noosid_recovery_codes (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX noosid_recovery_user ON noosid_recovery_codes (user_id);

-- A merchant asks the shopper to link: short code shown as a QR at the merchant.
CREATE TABLE noosid_link_codes (
  code TEXT PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  customer_ref TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_by UUID REFERENCES noosid_users(id),
  claimed_at TIMESTAMPTZ
);

CREATE TABLE noosid_links (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  customer_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','REVOKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX noosid_links_active ON noosid_links (tenant_id, livemode, customer_ref) WHERE status = 'ACTIVE';
CREATE INDEX noosid_links_user ON noosid_links (user_id, status);

-- A payment waiting for the shopper's passkey. The WebAuthn challenge IS the
-- hash of the canonical transaction (amount, currency, merchant, order, action):
-- dynamic linking, so an approval cannot be replayed for a different payment.
CREATE TABLE noosid_approvals (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  session_id UUID NOT NULL UNIQUE REFERENCES tx_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES noosid_users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','DENIED','EXPIRED')),
  credential_id TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  decided_at TIMESTAMPTZ
);
CREATE INDEX noosid_approvals_user ON noosid_approvals (user_id, status, created_at DESC);

ALTER TABLE tx_sessions ADD COLUMN approval_method TEXT;
ALTER TABLE tx_sessions ADD COLUMN noosid_user_id UUID;
