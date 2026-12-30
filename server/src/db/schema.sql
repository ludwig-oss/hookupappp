-- Users: id, email, password, name, username + JSONB for the rest
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- Love Life feed posts
CREATE TABLE IF NOT EXISTS dating_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  content_type TEXT NOT NULL,
  content TEXT NOT NULL,
  title TEXT,
  tags JSONB DEFAULT '[]',
  likes INT NOT NULL DEFAULT 0,
  shares INT NOT NULL DEFAULT 0,
  comments JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dating_posts_created_at ON dating_posts(created_at DESC);

-- Chat messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read BOOLEAN NOT NULL DEFAULT false,
  kind TEXT NOT NULL DEFAULT 'text',
  payload JSONB
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(from_user_id, to_user_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

CREATE TABLE IF NOT EXISTS guide_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  categories JSONB NOT NULL DEFAULT '[]',
  region TEXT,
  experience TEXT,
  qualifications TEXT,
  identification_url TEXT,
  widget_answers JSONB NOT NULL DEFAULT '[]',
  proof_per_category JSONB NOT NULL DEFAULT '{}',
  auto_approved BOOLEAN NOT NULL DEFAULT false,
  decision_due_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guide_applications_user ON guide_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_guide_applications_status ON guide_applications(status);
ALTER TABLE guide_applications ADD COLUMN IF NOT EXISTS widget_answers JSONB NOT NULL DEFAULT '[]';
ALTER TABLE guide_applications ADD COLUMN IF NOT EXISTS proof_per_category JSONB NOT NULL DEFAULT '{}';
ALTER TABLE guide_applications ADD COLUMN IF NOT EXISTS auto_approved BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE guide_applications ADD COLUMN IF NOT EXISTS decision_due_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS guide_wallets (
  user_id TEXT PRIMARY KEY,
  available_balance_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  held_balance_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  pending_balance_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_earned_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_withdrawn_eur NUMERIC(12,2) NOT NULL DEFAULT 0,
  paypal_email TEXT,
  paypal_merchant_id TEXT,
  paypal_onboarding_status TEXT NOT NULL DEFAULT 'not_started',
  paypal_tracking_id TEXT,
  bank_account_label TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guide_wallets_merchant ON guide_wallets(paypal_merchant_id);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  amount_eur NUMERIC(12,2) NOT NULL,
  net_to_guide_eur NUMERIC(12,2),
  platform_fee_eur NUMERIC(12,2),
  request_id TEXT,
  booking_id TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wallet_withdrawals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount_eur NUMERIC(12,2) NOT NULL,
  method TEXT NOT NULL DEFAULT 'paypal',
  paypal_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  admin_note TEXT,
  captured_authorization_ids JSONB NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_wallet_withdrawals_user ON wallet_withdrawals(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wallet_withdrawals_status ON wallet_withdrawals(status);

CREATE TABLE IF NOT EXISTS paypal_authorizations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  authorization_id TEXT NOT NULL UNIQUE,
  request_id TEXT,
  session_id TEXT,
  payer_user_id TEXT,
  gross_eur NUMERIC(12,2) NOT NULL,
  platform_fee_eur NUMERIC(12,2) NOT NULL,
  guide_share_eur NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EUR',
  merchant_id TEXT,
  status TEXT NOT NULL DEFAULT 'authorized',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  captured_at TIMESTAMPTZ,
  capture_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_paypal_auth_user ON paypal_authorizations(user_id, status);
CREATE INDEX IF NOT EXISTS idx_paypal_auth_request ON paypal_authorizations(request_id);

CREATE TABLE IF NOT EXISTS recap_recaps (
  user_id TEXT NOT NULL,
  period_type TEXT NOT NULL,
  period_key TEXT NOT NULL,
  payload JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, period_type, period_key)
);
CREATE INDEX IF NOT EXISTS idx_recap_recaps_user ON recap_recaps(user_id, computed_at DESC);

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

CREATE TABLE IF NOT EXISTS review_gate_states (
  user_id TEXT PRIMARY KEY,
  last_prompt_at TIMESTAMPTZ,
  store_review_submitted BOOLEAN NOT NULL DEFAULT false,
  last_sentiment TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_feedback (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  sentiment TEXT NOT NULL,
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'review_gate',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_app_feedback_user ON app_feedback(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS support_chat_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  actions JSONB,
  escalate BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_support_chat_user ON support_chat_messages(user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal',
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_support_tickets_user ON support_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_tickets_priority ON support_tickets(priority, status, created_at DESC);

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

CREATE TABLE IF NOT EXISTS dance_pairs (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dance_pair_locks (
  user_id TEXT PRIMARY KEY,
  misses INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS double_date_links (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS security_audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event TEXT NOT NULL,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS hashed_contacts (
  user_id TEXT NOT NULL,
  phone_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, phone_hash)
);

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

CREATE TABLE IF NOT EXISTS vibe_waves (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  zone_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

-- Closet / itinerary tables: server/src/db/closet-schema.sql (applied in runSchema).

-- Row Level Security is enabled at runtime via server/src/db/rls.ts (runSchema on startup).
-- Policies use session vars app.current_user_id and app.bypass_rls set per request.
