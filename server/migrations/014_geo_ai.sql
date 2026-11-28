-- Phase 8: shopper location from the Cloudflare edge (country/city/coarse
-- coordinates — never stored with the IP), and merchant anomaly alerts.
CREATE TABLE device_geo (
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  device_ref TEXT NOT NULL,
  country TEXT,
  city TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, livemode, device_ref)
);

ALTER TABLE tx_sessions ADD COLUMN geo_country TEXT;
ALTER TABLE tx_sessions ADD COLUMN geo_city TEXT;
ALTER TABLE tx_sessions ADD COLUMN geo_lat DOUBLE PRECISION;
ALTER TABLE tx_sessions ADD COLUMN geo_lon DOUBLE PRECISION;
CREATE INDEX tx_sessions_geo ON tx_sessions (tenant_id, livemode, created_at DESC) WHERE geo_country IS NOT NULL;

CREATE TABLE anomaly_alerts (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  kind TEXT NOT NULL,
  dedupe TEXT NOT NULL,
  detail JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, livemode, dedupe)
);
CREATE INDEX anomaly_alerts_tenant ON anomaly_alerts (tenant_id, livemode, created_at DESC);

-- Provider outcomes that arrived before the merchant linked the payment to a
-- session (e.g. an instant dispute): applied when attachPayment comes in.
CREATE TABLE pending_outcomes (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  refs TEXT[] NOT NULL,
  label TEXT NOT NULL CHECK (label IN ('fraud','legit')),
  why TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX pending_outcomes_refs ON pending_outcomes USING GIN (refs);
