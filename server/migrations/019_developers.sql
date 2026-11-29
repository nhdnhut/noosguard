-- Phase 10: developer platform.
-- Hosted protected checkout pages: the shop's server creates one, the shopper
-- signs / approves on NoosGuard's page, and is sent back with a signed result.
CREATE TABLE checkout_pages (
  id TEXT PRIMARY KEY,                       -- unguessable (randomToken), used in the URL
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  session_id UUID NOT NULL REFERENCES tx_sessions(id) ON DELETE CASCADE,
  return_url TEXT NOT NULL,
  cancel_url TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'vi',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','DONE','CANCELLED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX checkout_pages_tenant ON checkout_pages (tenant_id, livemode, created_at DESC);

-- Webhook developer tools: what was actually sent and answered, and replays.
ALTER TABLE webhook_deliveries ADD COLUMN last_signature TEXT;
ALTER TABLE webhook_deliveries ADD COLUMN last_response TEXT;
ALTER TABLE webhook_deliveries ADD COLUMN replay_of UUID;
