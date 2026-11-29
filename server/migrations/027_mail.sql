-- Outgoing email: the language each person reads, a send log (no message
-- bodies: they can hold one-time links) and staff switches per message type.
ALTER TABLE users ADD COLUMN locale TEXT CHECK (locale IN ('vi','en'));
CREATE TABLE mail_log (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  locale TEXT,
  status TEXT NOT NULL CHECK (status IN ('SENT','FAILED','NOT_CONFIGURED','DISABLED')),
  error TEXT,
  message_id TEXT,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  triggered_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX mail_log_created ON mail_log (created_at DESC);
CREATE INDEX mail_log_kind ON mail_log (kind, created_at DESC);
CREATE TABLE mail_settings (
  kind TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
