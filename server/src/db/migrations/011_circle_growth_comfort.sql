CREATE TABLE IF NOT EXISTS hashed_contacts (
  user_id TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, phone_hash)
);
CREATE INDEX IF NOT EXISTS idx_hashed_contacts_hash ON hashed_contacts(phone_hash);

CREATE TABLE IF NOT EXISTS inner_circle_links (
  user_id TEXT NOT NULL,
  friend_user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, friend_user_id)
);

CREATE TABLE IF NOT EXISTS interaction_history (
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_a, user_b, kind)
);
CREATE INDEX IF NOT EXISTS idx_interaction_history_pair ON interaction_history(user_a, user_b);

CREATE TABLE IF NOT EXISTS vibe_waves (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  zone_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vibe_waves_to ON vibe_waves(to_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS circle_overlap_decisions (
  viewer_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  decision TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (viewer_id, target_id)
);

CREATE TABLE IF NOT EXISTS nearby_hint_state (
  user_id TEXT PRIMARY KEY,
  hint_id TEXT NOT NULL,
  match_percent INT NOT NULL,
  shared_interest TEXT,
  zone_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
