-- Platform administration (admin.noosguard…/ops): account suspension,
-- staff-issued password resets, individual sellers.

ALTER TABLE tenants ADD COLUMN suspended_at TIMESTAMPTZ;
ALTER TABLE tenants ADD COLUMN suspended_reason TEXT;
-- 'BUSINESS' (company) or 'INDIVIDUAL' (solo seller); distinct from the legacy `kind`.
ALTER TABLE tenants ADD COLUMN account_type TEXT NOT NULL DEFAULT 'BUSINESS';

CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);

CREATE INDEX tx_sessions_created_idx ON tx_sessions (created_at DESC);
CREATE INDEX webhook_deliveries_status_idx ON webhook_deliveries (status, created_at DESC);
CREATE INDEX audit_events_created_idx ON audit_events (created_at DESC);
