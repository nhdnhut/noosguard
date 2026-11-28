-- Phase 6: integration log (no bodies, no secrets) and saved integration checks.
CREATE TABLE api_request_log (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status INT NOT NULL,
  ms INT NOT NULL,
  error_code TEXT,
  key_prefix TEXT,
  sdk TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX api_request_log_tenant ON api_request_log (tenant_id, livemode, created_at DESC);

CREATE TABLE integration_checks (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL,
  results JSONB NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX integration_checks_tenant ON integration_checks (tenant_id, livemode, created_at DESC);
