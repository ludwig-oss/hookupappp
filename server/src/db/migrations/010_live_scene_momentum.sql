CREATE TABLE IF NOT EXISTS daily_momentum (
  user_id TEXT NOT NULL,
  day_key TEXT NOT NULL,
  picks BOOLEAN NOT NULL DEFAULT false,
  opener BOOLEAN NOT NULL DEFAULT false,
  reply BOOLEAN NOT NULL DEFAULT false,
  scene BOOLEAN NOT NULL DEFAULT false,
  percent INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, day_key)
);

CREATE TABLE IF NOT EXISTS live_scene_status (
  user_id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  venue_label TEXT,
  detail TEXT,
  music_pref TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_live_scene_expires ON live_scene_status(expires_at);

CREATE TABLE IF NOT EXISTS scene_challenges (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT,
  kind TEXT NOT NULL,
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scene_challenges_status ON scene_challenges(status, created_at DESC);

CREATE TABLE IF NOT EXISTS double_date_links (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_double_date_users ON double_date_links(user_a, user_b);

CREATE TABLE IF NOT EXISTS security_audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_security_audit_user ON security_audit_log(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS missed_vibes (
  user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, target_user_id)
);

CREATE TABLE IF NOT EXISTS profile_reactions (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  sticker TEXT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profile_reactions_to ON profile_reactions(to_user_id, created_at DESC);
