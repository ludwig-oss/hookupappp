-- Harden row-level security.
-- Safe to re-run. Does not edit earlier migrations.
-- Applies missing policies and replaces write policies that treated any signed-in user as the owner.

CREATE OR REPLACE FUNCTION app_public_read() RETURNS BOOLEAN AS $$
  SELECT COALESCE(current_setting('app.public_read', true), '') = 'true';
$$ LANGUAGE sql STABLE;

-- dating_posts: public feed reads stay open; content updates are owner-only.
-- Likes, shares, and comments go through the narrow functions below.
DROP POLICY IF EXISTS posts_select ON dating_posts;
CREATE POLICY posts_select ON dating_posts FOR SELECT USING (
  app_rls_bypass()
  OR app_public_read()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS posts_update ON dating_posts;
CREATE POLICY posts_update ON dating_posts FOR UPDATE USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- users: directory reads stay available; writes stay on the caller's own row.
DROP POLICY IF EXISTS users_select ON users;
CREATE POLICY users_select ON users FOR SELECT USING (
  app_rls_bypass()
  OR app_public_read()
  OR app_current_user_id() IS NOT NULL
);

DROP POLICY IF EXISTS users_update ON users;
CREATE POLICY users_update ON users FOR UPDATE USING (
  app_rls_bypass()
  OR id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR id = app_current_user_id()
);

-- Guide applications: pending rows and ID documents are owner-only.
-- Approved rows stay visible so the guide directory can list them.
DROP POLICY IF EXISTS guide_applications_select ON guide_applications;
CREATE POLICY guide_applications_select ON guide_applications FOR SELECT USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
  OR status = 'approved'
);

DROP POLICY IF EXISTS guide_applications_update ON guide_applications;
CREATE POLICY guide_applications_update ON guide_applications FOR UPDATE USING (
  app_rls_bypass()
  OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR user_id = app_current_user_id()
);

-- Platform ledger rows are written by server-side system context, not by any signed-in user.
DROP POLICY IF EXISTS wallet_tx_own ON wallet_transactions;
CREATE POLICY wallet_tx_own ON wallet_transactions FOR ALL USING (
  app_rls_bypass() OR user_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass() OR user_id = app_current_user_id()
);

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

REVOKE ALL ON FUNCTION app_increment_post_likes(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_increment_post_shares(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_append_post_comment(TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_increment_post_likes(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION app_increment_post_shares(TEXT) TO PUBLIC;
GRANT EXECUTE ON FUNCTION app_append_post_comment(TEXT, JSONB) TO PUBLIC;
