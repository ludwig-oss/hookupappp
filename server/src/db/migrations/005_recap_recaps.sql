CREATE TABLE IF NOT EXISTS recap_recaps (
  user_id TEXT NOT NULL,
  period_type TEXT NOT NULL,
  period_key TEXT NOT NULL,
  payload JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, period_type, period_key)
);
CREATE INDEX IF NOT EXISTS idx_recap_recaps_user ON recap_recaps(user_id, computed_at DESC);
