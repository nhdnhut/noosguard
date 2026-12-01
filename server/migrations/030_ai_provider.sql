-- Per-business AI provider for NoosAI explanations. Default 'noosai': only the
-- built-in model's own explanation, nothing leaves NoosGuard. 'platform' uses
-- the Claude access NoosGuard is configured with; 'own' uses the business's own
-- Anthropic-compatible key (encrypted at rest).
CREATE TABLE tenant_ai_settings (
  tenant_id UUID PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'noosai' CHECK (mode IN ('noosai', 'platform', 'own')),
  base_url TEXT,
  api_key_enc TEXT,
  key_hint TEXT,
  model TEXT,
  daily_cap INTEGER NOT NULL DEFAULT 200 CHECK (daily_cap BETWEEN 1 AND 5000),
  last_ok_at TIMESTAMPTZ,
  last_error TEXT,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
