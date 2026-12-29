-- Connection mechanics: conversation state, referrals, message metadata.

ALTER TABLE messages ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'text';
ALTER TABLE messages ADD COLUMN IF NOT EXISTS payload JSONB;

CREATE TABLE IF NOT EXISTS conversation_states (
  pair_key TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  last_message_at TIMESTAMPTZ,
  last_human_message_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  archive_reason TEXT,
  revive_requested_by TEXT,
  revive_accepted BOOLEAN NOT NULL DEFAULT false,
  revive_used BOOLEAN NOT NULL DEFAULT false,
  nudge_48h_sent_at TIMESTAMPTZ,
  icebreaker_kind TEXT,
  icebreaker_ref TEXT,
  icebreaker_label TEXT,
  icebreaker_media_url TEXT,
  blind_mode BOOLEAN NOT NULL DEFAULT false,
  blind_reveal_a BOOLEAN NOT NULL DEFAULT false,
  blind_reveal_b BOOLEAN NOT NULL DEFAULT false,
  message_count INT NOT NULL DEFAULT 0,
  human_from_a BOOLEAN NOT NULL DEFAULT false,
  human_from_b BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conversation_states_user_a ON conversation_states(user_a);
CREATE INDEX IF NOT EXISTS idx_conversation_states_user_b ON conversation_states(user_b);

CREATE TABLE IF NOT EXISTS referrals (
  code TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_referrals_owner ON referrals(owner_user_id);

CREATE TABLE IF NOT EXISTS referral_redemptions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  referrer_id TEXT NOT NULL,
  referee_id TEXT NOT NULL,
  boost_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_redemptions_referee ON referral_redemptions(referee_id);
