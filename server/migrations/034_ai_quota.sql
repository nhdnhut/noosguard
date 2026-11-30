-- Quota snapshots for AI providers (from gateways that publish /api/key-info),
-- used for the admin view, low-quota warnings and automatic failover.
ALTER TABLE ai_providers ADD COLUMN quota JSONB;
ALTER TABLE ai_providers ADD COLUMN quota_checked_at TIMESTAMPTZ;
ALTER TABLE ai_providers ADD COLUMN priority INTEGER NOT NULL DEFAULT 100;
