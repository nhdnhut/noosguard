-- pending_outcomes was added to 014 after 014 had already run in production, so
-- production never got it (disputes that arrive before the payment is linked failed).
-- Created here, idempotently. Migrations are immutable from now on (checksums).
-- Provider outcomes that arrived before the merchant linked the payment to a
-- session (e.g. an instant dispute): applied when attachPayment comes in.
CREATE TABLE IF NOT EXISTS pending_outcomes (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  refs TEXT[] NOT NULL,
  label TEXT NOT NULL CHECK (label IN ('fraud','legit')),
  why TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pending_outcomes_refs ON pending_outcomes USING GIN (refs);
