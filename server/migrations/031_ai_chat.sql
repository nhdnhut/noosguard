-- Dashboard assistant usage: one row per question. The conversation itself is
-- not stored; only who asked, which tools ran and the token counts.
CREATE TABLE ai_chat_log (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  livemode BOOLEAN NOT NULL DEFAULT FALSE,
  user_id TEXT,
  user_label TEXT,
  model TEXT NOT NULL,
  tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_chat_log_tenant ON ai_chat_log (tenant_id, created_at DESC);
