-- Emoji-only chat challenges for new matches, plus blind voice speed-date radio.

CREATE TABLE IF NOT EXISTS emoji_chat_challenges (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  remaining INT NOT NULL DEFAULT 6,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  reason TEXT NOT NULL DEFAULT 'new_match',
  UNIQUE (user_a, user_b)
);
CREATE INDEX IF NOT EXISTS idx_emoji_chat_challenges_users ON emoji_chat_challenges(user_a, user_b, status);

CREATE TABLE IF NOT EXISTS voice_speed_queue (
  user_id TEXT PRIMARY KEY,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  skipped_ids JSONB NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS voice_speed_sessions (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'live',
  label TEXT NOT NULL DEFAULT 'new',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  clip_a TEXT,
  clip_b TEXT,
  like_a BOOLEAN,
  like_b BOOLEAN,
  revealed BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS idx_voice_speed_sessions_users ON voice_speed_sessions(user_a, user_b, status);
