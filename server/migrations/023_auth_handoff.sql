-- One-time handoff of a console session to another console host (dash ↔ admin):
-- cookies are per host, so the target host trades this token for its own session.
CREATE TABLE auth_handoffs (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mfa BOOLEAN NOT NULL DEFAULT FALSE,
  target TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
