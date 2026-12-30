-- Admin-published Studio pictures and videos. Isolated from users and posts.

CREATE TABLE IF NOT EXISTS studio_media (
  id TEXT PRIMARY KEY,
  uploaded_by_admin_id TEXT NOT NULL,
  media_type TEXT NOT NULL,
  media_url TEXT NOT NULL,
  thumbnail_url TEXT,
  title TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  feature_tag TEXT NOT NULL DEFAULT 'prompt',
  vibe_tag TEXT NOT NULL DEFAULT '',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  usage_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_media_feed
  ON studio_media (is_active, is_pinned DESC, created_at DESC);

ALTER TABLE studio_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_media FORCE ROW LEVEL SECURITY;
