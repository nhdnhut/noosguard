-- Cached explanations of held payments (Phase 3). source: 'model' (built
-- from the scoring model's own contributions) or 'claude' (LLM, advisory).
CREATE TABLE ai_explanations (
  session_id UUID NOT NULL REFERENCES tx_sessions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  locale TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('model','claude')),
  body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, locale, source)
);
CREATE INDEX ai_explanations_tenant_day ON ai_explanations (tenant_id, source, created_at);

-- Who suggested what and who decided (the AI only advises).
ALTER TABLE tx_sessions ADD COLUMN ai_suggestion TEXT;
