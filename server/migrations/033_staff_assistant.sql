-- Admin-site assistant usage: one row per staff question, without content.
CREATE TABLE ai_staff_chat_log (
  id UUID PRIMARY KEY,
  user_id TEXT,
  user_label TEXT,
  model TEXT NOT NULL,
  tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_staff_chat_log_created ON ai_staff_chat_log (created_at DESC);
