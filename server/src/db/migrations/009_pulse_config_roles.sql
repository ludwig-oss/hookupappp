-- Feature wish-list pulse, remote app config, and community roles.

CREATE TABLE IF NOT EXISTS feature_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  sentiment TEXT NOT NULL,
  wish_text TEXT NOT NULL DEFAULT '',
  category_tag TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  flagged_urgent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_feature_feedback_status ON feature_feedback(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feature_feedback_user ON feature_feedback(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS app_config (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
