-- Daily shared streaks, activity catalog, sessions, and monthly unlocks.

CREATE TABLE IF NOT EXISTS shared_activities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  audience TEXT NOT NULL,
  category TEXT NOT NULL,
  game_kind TEXT NOT NULL,
  month_batch TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  source TEXT NOT NULL DEFAULT 'catalog',
  creator_user_id TEXT,
  creator_name TEXT,
  payload JSONB NOT NULL DEFAULT '{}',
  times_played INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_shared_activities_month ON shared_activities(month_batch, status);
CREATE INDEX IF NOT EXISTS idx_shared_activities_audience ON shared_activities(audience, status, times_played DESC);
CREATE INDEX IF NOT EXISTS idx_shared_activities_creator ON shared_activities(creator_user_id, status);

CREATE TABLE IF NOT EXISTS shared_streaks (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  streak_count INT NOT NULL DEFAULT 0,
  longest_streak INT NOT NULL DEFAULT 0,
  last_completed_at TIMESTAMPTZ,
  last_completed_day TEXT,
  window_expires_at TIMESTAMPTZ,
  freeze_until TIMESTAMPTZ,
  freeze_tokens INT NOT NULL DEFAULT 1,
  recover_until TIMESTAMPTZ,
  recover_used_at TIMESTAMPTZ,
  previous_streak INT NOT NULL DEFAULT 0,
  requested_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_a, user_b, kind)
);
CREATE INDEX IF NOT EXISTS idx_shared_streaks_user_a ON shared_streaks(user_a, status);
CREATE INDEX IF NOT EXISTS idx_shared_streaks_user_b ON shared_streaks(user_b, status);
CREATE INDEX IF NOT EXISTS idx_shared_streaks_window ON shared_streaks(status, window_expires_at);

CREATE TABLE IF NOT EXISTS shared_streak_sessions (
  id TEXT PRIMARY KEY,
  streak_id TEXT NOT NULL,
  day_key TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  user_a_done BOOLEAN NOT NULL DEFAULT false,
  user_b_done BOOLEAN NOT NULL DEFAULT false,
  user_a_payload JSONB,
  user_b_payload JSONB,
  completed_at TIMESTAMPTZ,
  is_recovery BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (streak_id, day_key)
);
CREATE INDEX IF NOT EXISTS idx_shared_streak_sessions_streak ON shared_streak_sessions(streak_id, day_key DESC);

CREATE TABLE IF NOT EXISTS shared_activity_months (
  month_batch TEXT PRIMARY KEY,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  activity_count INT NOT NULL DEFAULT 0
);
