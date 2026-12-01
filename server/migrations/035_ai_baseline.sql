-- NoosAI baseline: a platform model trained only on Sandbox Lab ground truth
-- (synthetic attacks and purchases, never a business's real customers). It
-- scores payments of businesses that have no champion model of their own yet.
CREATE TABLE ai_baseline_models (
  id UUID PRIMARY KEY,
  version TEXT NOT NULL,
  algorithm TEXT NOT NULL,
  params JSONB NOT NULL,
  metrics JSONB NOT NULL,
  training JSONB NOT NULL,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  trained_by TEXT NOT NULL,
  trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX ai_baseline_one_active ON ai_baseline_models (active) WHERE active;
