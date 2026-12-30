-- Personal / goals video feed, daily reels, and the 3-match Potential Matches vault.

CREATE TABLE IF NOT EXISTS video_feed_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'personal',
  media_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  narration TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_video_feed_posts_kind ON video_feed_posts(kind, created_at DESC);

CREATE TABLE IF NOT EXISTS video_feed_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  content TEXT NOT NULL,
  reply_to_id TEXT,
  reply_to_user_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_video_feed_comments_post ON video_feed_comments(post_id, created_at);

CREATE TABLE IF NOT EXISTS video_feed_watches (
  user_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decision TEXT,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS video_feed_state (
  user_id TEXT PRIMARY KEY,
  reject_streak INT NOT NULL DEFAULT 0,
  last_override_at TIMESTAMPTZ,
  last_override_user_id TEXT
);

CREATE TABLE IF NOT EXISTS daily_reels (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  prompt_id TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  media_url TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'photo',
  caption TEXT NOT NULL DEFAULT '',
  day TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_reels_day ON daily_reels(day, user_id);

CREATE TABLE IF NOT EXISTS daily_reel_matches (
  user_id TEXT NOT NULL,
  other_user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  score INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, other_user_id)
);
CREATE INDEX IF NOT EXISTS idx_daily_reel_matches_status ON daily_reel_matches(user_id, status);
