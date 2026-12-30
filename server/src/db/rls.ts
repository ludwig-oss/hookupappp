/** PostgreSQL RLS policies — applied on startup when DATABASE_URL is set. */

export const RLS_SQL = `
-- Session helpers (read by policies)
CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS TEXT AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_rls_bypass() RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_setting('app.bypass_rls', true), '') = 'true';
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_public_read() RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_setting('app.public_read', true), '') = 'true';
$$ LANGUAGE sql STABLE;

-- ========== messages ==========
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS messages_select ON messages;
CREATE POLICY messages_select ON messages FOR SELECT USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
);

DROP POLICY IF EXISTS messages_insert ON messages;
CREATE POLICY messages_insert ON messages FOR INSERT WITH CHECK (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
);

DROP POLICY IF EXISTS messages_update ON messages;
CREATE POLICY messages_update ON messages FOR UPDATE USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
);

DROP POLICY IF EXISTS messages_delete ON messages;
CREATE POLICY messages_delete ON messages FOR DELETE USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
);

-- ========== dating_posts ==========
ALTER TABLE dating_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE dating_posts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS posts_select ON dating_posts;
CREATE POLICY posts_select ON dating_posts FOR SELECT USING (
  app_rls_bypass()
  OR app_public_read()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS posts_insert ON dating_posts;
CREATE POLICY posts_insert ON dating_posts FOR INSERT WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

DROP POLICY IF EXISTS posts_update ON dating_posts;
CREATE POLICY posts_update ON dating_posts FOR UPDATE USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

DROP POLICY IF EXISTS posts_delete ON dating_posts;
CREATE POLICY posts_delete ON dating_posts FOR DELETE USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- ========== users ==========
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_select ON users;
CREATE POLICY users_select ON users FOR SELECT USING (
  app_rls_bypass()
  OR app_public_read()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS users_insert ON users;
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (app_rls_bypass());

DROP POLICY IF EXISTS users_update ON users;
CREATE POLICY users_update ON users FOR UPDATE USING (
  app_rls_bypass()
  OR id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR id = app_current_user_id()
);

DROP POLICY IF EXISTS users_delete ON users;
CREATE POLICY users_delete ON users FOR DELETE USING (
  app_rls_bypass()
);

-- ========== profile_stories ==========
ALTER TABLE profile_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_stories FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_stories_select ON profile_stories;
CREATE POLICY profile_stories_select ON profile_stories FOR SELECT USING (
  app_rls_bypass()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS profile_stories_write ON profile_stories;
CREATE POLICY profile_stories_write ON profile_stories FOR ALL USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- ========== profile_highlights ==========
ALTER TABLE profile_highlights ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_highlights FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_highlights_select ON profile_highlights;
CREATE POLICY profile_highlights_select ON profile_highlights FOR SELECT USING (
  app_rls_bypass()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS profile_highlights_write ON profile_highlights;
CREATE POLICY profile_highlights_write ON profile_highlights FOR ALL USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- ========== guide_applications ==========
ALTER TABLE guide_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_applications FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS guide_applications_select ON guide_applications;
CREATE POLICY guide_applications_select ON guide_applications FOR SELECT USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
  OR status = 'approved'
);

DROP POLICY IF EXISTS guide_applications_insert ON guide_applications;
CREATE POLICY guide_applications_insert ON guide_applications FOR INSERT WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

DROP POLICY IF EXISTS guide_applications_update ON guide_applications;
CREATE POLICY guide_applications_update ON guide_applications FOR UPDATE USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- ========== guide wallets / PayPal holds ==========
ALTER TABLE guide_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_wallets FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS guide_wallets_own ON guide_wallets;
CREATE POLICY guide_wallets_own ON guide_wallets FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wallet_tx_own ON wallet_transactions;
CREATE POLICY wallet_tx_own ON wallet_transactions FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE wallet_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_withdrawals FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS wallet_wd_own ON wallet_withdrawals;
CREATE POLICY wallet_wd_own ON wallet_withdrawals FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE paypal_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE paypal_authorizations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS paypal_auth_own ON paypal_authorizations;
CREATE POLICY paypal_auth_own ON paypal_authorizations FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

-- ========== tables that previously had no RLS ==========
ALTER TABLE reserved_usernames ENABLE ROW LEVEL SECURITY;
ALTER TABLE reserved_usernames FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS reserved_usernames_select ON reserved_usernames;
CREATE POLICY reserved_usernames_select ON reserved_usernames FOR SELECT USING (
  app_rls_bypass() OR user_id = app_current_user_id()
);
DROP POLICY IF EXISTS reserved_usernames_write ON reserved_usernames;
CREATE POLICY reserved_usernames_write ON reserved_usernames FOR ALL USING (
  app_rls_bypass()
) WITH CHECK (
  app_rls_bypass()
);

ALTER TABLE activity_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_interests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS activity_interests_select ON activity_interests;
CREATE POLICY activity_interests_select ON activity_interests FOR SELECT USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS activity_interests_insert ON activity_interests;
CREATE POLICY activity_interests_insert ON activity_interests FOR INSERT WITH CHECK (
  app_rls_bypass() OR from_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS activity_interests_update ON activity_interests;
CREATE POLICY activity_interests_update ON activity_interests FOR UPDATE USING (
  app_rls_bypass() OR to_user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR to_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS activity_interests_delete ON activity_interests;
CREATE POLICY activity_interests_delete ON activity_interests FOR DELETE USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
);

ALTER TABLE connection_buzzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE connection_buzzes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS connection_buzzes_select ON connection_buzzes;
CREATE POLICY connection_buzzes_select ON connection_buzzes FOR SELECT USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS connection_buzzes_insert ON connection_buzzes;
CREATE POLICY connection_buzzes_insert ON connection_buzzes FOR INSERT WITH CHECK (
  app_rls_bypass() OR from_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS connection_buzzes_update ON connection_buzzes;
CREATE POLICY connection_buzzes_update ON connection_buzzes FOR UPDATE USING (
  app_rls_bypass() OR to_user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR to_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS connection_buzzes_delete ON connection_buzzes;
CREATE POLICY connection_buzzes_delete ON connection_buzzes FOR DELETE USING (
  app_rls_bypass() OR from_user_id = app_current_user_id()
);

-- ========== recap recaps ==========
ALTER TABLE recap_recaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE recap_recaps FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS recap_recaps_own ON recap_recaps;
CREATE POLICY recap_recaps_own ON recap_recaps FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

-- ========== conversation states / referrals ==========
ALTER TABLE conversation_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_states FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS conversation_states_party ON conversation_states;
CREATE POLICY conversation_states_party ON conversation_states FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referrals_read ON referrals;
CREATE POLICY referrals_read ON referrals FOR SELECT USING (
  app_rls_bypass() OR owner_user_id = app_current_user_id() OR app_current_user_id() IS NOT NULL
);
DROP POLICY IF EXISTS referrals_write ON referrals;
CREATE POLICY referrals_write ON referrals FOR INSERT WITH CHECK (
  app_rls_bypass() OR owner_user_id = app_current_user_id()
);

ALTER TABLE referral_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_redemptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referral_redemptions_party ON referral_redemptions;
CREATE POLICY referral_redemptions_party ON referral_redemptions FOR ALL USING (
  app_rls_bypass() OR referrer_id = app_current_user_id() OR referee_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR referee_id = app_current_user_id()
);

ALTER TABLE review_gate_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_gate_states FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS review_gate_states_own ON review_gate_states;
CREATE POLICY review_gate_states_own ON review_gate_states FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE app_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_feedback FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_feedback_own ON app_feedback;
CREATE POLICY app_feedback_own ON app_feedback FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE support_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_chat_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS support_chat_messages_own ON support_chat_messages;
CREATE POLICY support_chat_messages_own ON support_chat_messages FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_tickets FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS support_tickets_own ON support_tickets;
CREATE POLICY support_tickets_own ON support_tickets FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE account_exit_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_exit_reasons FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS account_exit_reasons_insert ON account_exit_reasons;
CREATE POLICY account_exit_reasons_insert ON account_exit_reasons FOR INSERT WITH CHECK (
  app_rls_bypass() OR app_current_user_id() IS NOT NULL
);
DROP POLICY IF EXISTS account_exit_reasons_select ON account_exit_reasons;
CREATE POLICY account_exit_reasons_select ON account_exit_reasons FOR SELECT USING (app_rls_bypass());

ALTER TABLE green_flag_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE green_flag_invites FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS green_flag_invites_own ON green_flag_invites;
CREATE POLICY green_flag_invites_own ON green_flag_invites FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id() OR app_public_read()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE green_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE green_flags FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS green_flags_read ON green_flags;
CREATE POLICY green_flags_read ON green_flags FOR SELECT USING (
  app_rls_bypass() OR app_public_read() OR app_current_user_id() IS NOT NULL
);
DROP POLICY IF EXISTS green_flags_write ON green_flags;
CREATE POLICY green_flags_write ON green_flags FOR INSERT WITH CHECK (
  app_rls_bypass() OR app_public_read() OR user_id = app_current_user_id()
);

ALTER TABLE date_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE date_checkins FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS date_checkins_own ON date_checkins;
CREATE POLICY date_checkins_own ON date_checkins FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE feature_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_feedback FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS feature_feedback_own ON feature_feedback;
CREATE POLICY feature_feedback_own ON feature_feedback FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_config FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS app_config_read ON app_config;
CREATE POLICY app_config_read ON app_config FOR SELECT USING (
  app_rls_bypass() OR app_current_user_id() IS NOT NULL OR app_public_read()
);
DROP POLICY IF EXISTS app_config_write ON app_config;
CREATE POLICY app_config_write ON app_config FOR ALL USING (app_rls_bypass()) WITH CHECK (app_rls_bypass());

-- Likes, shares, and comments must not use a general UPDATE on dating_posts.
CREATE OR REPLACE FUNCTION app_increment_post_likes(p_post_id TEXT) RETURNS BOOLEAN AS $$
DECLARE
  updated_rows INT;
  previous TEXT;
BEGIN
  IF app_current_user_id() IS NULL AND NOT app_rls_bypass() THEN
    RETURN FALSE;
  END IF;
  previous := COALESCE(current_setting('app.bypass_rls', true), '');
  PERFORM set_config('app.bypass_rls', 'true', true);
  UPDATE dating_posts SET likes = likes + 1 WHERE id = p_post_id;
  PERFORM set_config('app.bypass_rls', previous, true);
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION app_increment_post_shares(p_post_id TEXT) RETURNS BOOLEAN AS $$
DECLARE
  updated_rows INT;
  previous TEXT;
BEGIN
  IF app_current_user_id() IS NULL AND NOT app_rls_bypass() THEN
    RETURN FALSE;
  END IF;
  previous := COALESCE(current_setting('app.bypass_rls', true), '');
  PERFORM set_config('app.bypass_rls', 'true', true);
  UPDATE dating_posts SET shares = shares + 1 WHERE id = p_post_id;
  PERFORM set_config('app.bypass_rls', previous, true);
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

ALTER TABLE daily_momentum ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_momentum FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_momentum_own ON daily_momentum;
CREATE POLICY daily_momentum_own ON daily_momentum FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE live_scene_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_scene_status FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS live_scene_read ON live_scene_status;
CREATE POLICY live_scene_read ON live_scene_status FOR SELECT USING (
  app_rls_bypass() OR app_current_user_id() IS NOT NULL
);
DROP POLICY IF EXISTS live_scene_write ON live_scene_status;
CREATE POLICY live_scene_write ON live_scene_status FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE scene_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE scene_challenges FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS scene_challenges_rw ON scene_challenges;
CREATE POLICY scene_challenges_rw ON scene_challenges FOR ALL USING (
  app_rls_bypass()
  OR from_user_id = app_current_user_id()
  OR to_user_id = app_current_user_id()
  OR to_user_id IS NULL
) WITH CHECK (
  app_rls_bypass() OR from_user_id = app_current_user_id() OR to_user_id = app_current_user_id()
);

ALTER TABLE double_date_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE double_date_links FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS double_date_rw ON double_date_links;
CREATE POLICY double_date_rw ON double_date_links FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE security_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_log FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS security_audit_own ON security_audit_log;
CREATE POLICY security_audit_own ON security_audit_log FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE missed_vibes ENABLE ROW LEVEL SECURITY;
ALTER TABLE missed_vibes FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS missed_vibes_own ON missed_vibes;
CREATE POLICY missed_vibes_own ON missed_vibes FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE profile_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_reactions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS profile_reactions_rw ON profile_reactions;
CREATE POLICY profile_reactions_rw ON profile_reactions FOR ALL USING (
  app_rls_bypass() OR from_user_id = app_current_user_id() OR to_user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR from_user_id = app_current_user_id());

ALTER TABLE hashed_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hashed_contacts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS hashed_contacts_own ON hashed_contacts;
CREATE POLICY hashed_contacts_own ON hashed_contacts FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE inner_circle_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE inner_circle_links FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS inner_circle_own ON inner_circle_links;
CREATE POLICY inner_circle_own ON inner_circle_links FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE interaction_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_history FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS interaction_history_own ON interaction_history;
CREATE POLICY interaction_history_own ON interaction_history FOR SELECT USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);
DROP POLICY IF EXISTS interaction_history_write ON interaction_history;
CREATE POLICY interaction_history_write ON interaction_history FOR INSERT WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE vibe_waves ENABLE ROW LEVEL SECURITY;
ALTER TABLE vibe_waves FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS vibe_waves_rw ON vibe_waves;
CREATE POLICY vibe_waves_rw ON vibe_waves FOR ALL USING (
  app_rls_bypass() OR from_user_id = app_current_user_id() OR to_user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR from_user_id = app_current_user_id());

ALTER TABLE circle_overlap_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE circle_overlap_decisions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS circle_overlap_own ON circle_overlap_decisions;
CREATE POLICY circle_overlap_own ON circle_overlap_decisions FOR ALL USING (
  app_rls_bypass() OR viewer_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR viewer_id = app_current_user_id());

ALTER TABLE nearby_hint_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE nearby_hint_state FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS nearby_hint_own ON nearby_hint_state;
CREATE POLICY nearby_hint_own ON nearby_hint_state FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (app_rls_bypass() OR user_id = app_current_user_id());

ALTER TABLE shared_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_activities FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shared_activities_select ON shared_activities;
CREATE POLICY shared_activities_select ON shared_activities FOR SELECT USING (
  app_rls_bypass()
  OR status = 'approved'
  OR creator_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS shared_activities_insert ON shared_activities;
CREATE POLICY shared_activities_insert ON shared_activities FOR INSERT WITH CHECK (
  app_rls_bypass() OR creator_user_id = app_current_user_id()
);
DROP POLICY IF EXISTS shared_activities_update ON shared_activities;
CREATE POLICY shared_activities_update ON shared_activities FOR UPDATE USING (app_rls_bypass()) WITH CHECK (app_rls_bypass());

ALTER TABLE shared_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_streaks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shared_streaks_rw ON shared_streaks;
CREATE POLICY shared_streaks_rw ON shared_streaks FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE shared_streak_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_streak_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shared_streak_sessions_rw ON shared_streak_sessions;
CREATE POLICY shared_streak_sessions_rw ON shared_streak_sessions FOR ALL USING (
  app_rls_bypass()
  OR EXISTS (
    SELECT 1 FROM shared_streaks s
    WHERE s.id = streak_id AND (s.user_a = app_current_user_id() OR s.user_b = app_current_user_id())
  )
) WITH CHECK (
  app_rls_bypass()
  OR EXISTS (
    SELECT 1 FROM shared_streaks s
    WHERE s.id = streak_id AND (s.user_a = app_current_user_id() OR s.user_b = app_current_user_id())
  )
);

ALTER TABLE shared_activity_months ENABLE ROW LEVEL SECURITY;
ALTER TABLE shared_activity_months FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS shared_activity_months_read ON shared_activity_months;
CREATE POLICY shared_activity_months_read ON shared_activity_months FOR SELECT USING (
  app_rls_bypass() OR app_current_user_id() IS NOT NULL
);
DROP POLICY IF EXISTS shared_activity_months_write ON shared_activity_months;
CREATE POLICY shared_activity_months_write ON shared_activity_months FOR ALL USING (app_rls_bypass()) WITH CHECK (app_rls_bypass());

ALTER TABLE emoji_chat_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE emoji_chat_challenges FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS emoji_chat_challenges_rw ON emoji_chat_challenges;
CREATE POLICY emoji_chat_challenges_rw ON emoji_chat_challenges FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE voice_speed_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_speed_queue FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS voice_speed_queue_rw ON voice_speed_queue;
CREATE POLICY voice_speed_queue_rw ON voice_speed_queue FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE voice_speed_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_speed_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS voice_speed_sessions_rw ON voice_speed_sessions;
CREATE POLICY voice_speed_sessions_rw ON voice_speed_sessions FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE video_feed_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_feed_posts FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS video_feed_posts_read ON video_feed_posts;
CREATE POLICY video_feed_posts_read ON video_feed_posts FOR SELECT USING (app_rls_bypass() OR app_current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS video_feed_posts_write ON video_feed_posts;
CREATE POLICY video_feed_posts_write ON video_feed_posts FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE video_feed_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_feed_comments FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS video_feed_comments_rw ON video_feed_comments;
CREATE POLICY video_feed_comments_rw ON video_feed_comments FOR ALL USING (
  app_rls_bypass() OR app_current_user_id() IS NOT NULL
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE video_feed_watches ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_feed_watches FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS video_feed_watches_rw ON video_feed_watches;
CREATE POLICY video_feed_watches_rw ON video_feed_watches FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE video_feed_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_feed_state FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS video_feed_state_rw ON video_feed_state;
CREATE POLICY video_feed_state_rw ON video_feed_state FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE daily_reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reels FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_reels_read ON daily_reels;
CREATE POLICY daily_reels_read ON daily_reels FOR SELECT USING (app_rls_bypass() OR app_current_user_id() IS NOT NULL);
DROP POLICY IF EXISTS daily_reels_write ON daily_reels;
CREATE POLICY daily_reels_write ON daily_reels FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE daily_reel_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reel_matches FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_reel_matches_rw ON daily_reel_matches;
CREATE POLICY daily_reel_matches_rw ON daily_reel_matches FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id() OR other_user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id() OR other_user_id = app_current_user_id()
);

ALTER TABLE match_health_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_health_state FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS match_health_state_rw ON match_health_state;
CREATE POLICY match_health_state_rw ON match_health_state FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE radar_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_profiles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS radar_profiles_own ON radar_profiles;
CREATE POLICY radar_profiles_own ON radar_profiles FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE glowup_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE glowup_challenges FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS glowup_challenges_rw ON glowup_challenges;
CREATE POLICY glowup_challenges_rw ON glowup_challenges FOR ALL USING (
  app_rls_bypass() OR from_user_id = app_current_user_id() OR to_user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR from_user_id = app_current_user_id() OR to_user_id = app_current_user_id()
);

ALTER TABLE activity_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_plans FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS activity_plans_own ON activity_plans;
CREATE POLICY activity_plans_own ON activity_plans FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE dance_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE dance_pairs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dance_pairs_rw ON dance_pairs;
CREATE POLICY dance_pairs_rw ON dance_pairs FOR ALL USING (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_a = app_current_user_id() OR user_b = app_current_user_id()
);

ALTER TABLE dance_pair_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE dance_pair_locks FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dance_pair_locks_own ON dance_pair_locks;
CREATE POLICY dance_pair_locks_own ON dance_pair_locks FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

ALTER TABLE studio_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_media FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS studio_media_read ON studio_media;
CREATE POLICY studio_media_read ON studio_media FOR SELECT USING (
  app_rls_bypass() OR (app_current_user_id() IS NOT NULL AND is_active = TRUE)
);
DROP POLICY IF EXISTS studio_media_write ON studio_media;
CREATE POLICY studio_media_write ON studio_media FOR ALL USING (
  app_rls_bypass()
) WITH CHECK (
  app_rls_bypass()
);

CREATE OR REPLACE FUNCTION app_append_post_comment(p_post_id TEXT, p_comment JSONB) RETURNS BOOLEAN AS $$
DECLARE
  actor TEXT;
  updated_rows INT;
  previous TEXT;
BEGIN
  actor := app_current_user_id();
  IF actor IS NULL AND NOT app_rls_bypass() THEN
    RETURN FALSE;
  END IF;
  IF NOT app_rls_bypass() AND COALESCE(p_comment->>'userId', '') <> actor THEN
    RETURN FALSE;
  END IF;
  IF length(COALESCE(p_comment->>'content', '')) = 0 OR length(p_comment->>'content') > 2000 THEN
    RETURN FALSE;
  END IF;
  previous := COALESCE(current_setting('app.bypass_rls', true), '');
  PERFORM set_config('app.bypass_rls', 'true', true);
  UPDATE dating_posts
  SET comments = COALESCE(comments, '[]'::jsonb) || jsonb_build_array(p_comment)
  WHERE id = p_post_id;
  PERFORM set_config('app.bypass_rls', previous, true);
  GET DIAGNOSTICS updated_rows = ROW_COUNT;
  RETURN updated_rows > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
`
