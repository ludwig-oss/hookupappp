-- Isolated glow-up challenges and saved activity plans. Does not alter the users table.

CREATE TABLE IF NOT EXISTS glowup_challenges (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  from_suggestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  to_suggestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  from_vote TEXT,
  to_vote TEXT,
  makeover_guide TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glowup_challenges_from ON glowup_challenges(from_user_id, status);
CREATE INDEX IF NOT EXISTS idx_glowup_challenges_to ON glowup_challenges(to_user_id, status);

CREATE TABLE IF NOT EXISTS activity_plans (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idea_id TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_activity_plans_user ON activity_plans(user_id, created_at DESC);

ALTER TABLE glowup_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE glowup_challenges FORCE ROW LEVEL SECURITY;
ALTER TABLE activity_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_plans FORCE ROW LEVEL SECURITY;
