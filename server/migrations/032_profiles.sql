-- Profiles: avatars and business logos (raster images only, re-checked by
-- magic bytes on upload), email changes confirmed by a code sent to the new
-- address, and sign-ups confirmed by a code before the account exists.
CREATE TABLE media (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('avatar', 'logo')),
  mime TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
  bytes BYTEA NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE users ADD COLUMN avatar_id TEXT REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
ALTER TABLE tenants ADD COLUMN logo_id TEXT REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE tenants ADD COLUMN support_email TEXT;
ALTER TABLE tenants ADD COLUMN phone TEXT;
ALTER TABLE tenants ADD COLUMN legal_name TEXT;
ALTER TABLE tenants ADD COLUMN tax_id TEXT;
ALTER TABLE tenants ADD COLUMN address TEXT;

CREATE TABLE email_codes (
  id UUID PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'email_change')),
  email TEXT NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  payload_enc TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX email_codes_email ON email_codes (email, created_at DESC);

-- Platform settings staff change in the admin site (one row per key).
CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- AI providers NoosGuard offers (managed in the admin site). The default one
-- serves businesses that choose "NoosGuard's Claude" and the staff assistant.
CREATE TABLE ai_providers (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  base_url TEXT NOT NULL,
  api_key_enc TEXT NOT NULL,
  key_hint TEXT NOT NULL,
  model TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'env')),
  last_ok_at TIMESTAMPTZ,
  last_error TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX ai_providers_one_default ON ai_providers (is_default) WHERE is_default;

-- Existing accounts were created before codes existed; treat them as verified.
UPDATE users SET email_verified_at = created_at;
