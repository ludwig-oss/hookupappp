-- Account exit analytics, green-flag vouches, date check-ins.

CREATE TABLE IF NOT EXISTS account_exit_reasons (
  id TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS green_flag_invites (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_green_flag_invites_user ON green_flag_invites(user_id);

CREATE TABLE IF NOT EXISTS green_flags (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  friend_name TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_green_flags_user ON green_flags(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS date_checkins (
  id TEXT PRIMARY KEY,
  invite_message_id TEXT NOT NULL,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL,
  response_a TEXT,
  response_b TEXT,
  mutual_notified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_date_checkins_invite ON date_checkins(invite_message_id);
CREATE INDEX IF NOT EXISTS idx_date_checkins_users ON date_checkins(user_a, user_b);
