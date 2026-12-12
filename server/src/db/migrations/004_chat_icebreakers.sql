-- The Button host prompts for a two-person chat.
-- match_id is the canonical pair key: lowerUserId~higherUserId.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS chat_prompts (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL,
  user_a_id TEXT NOT NULL,
  user_b_id TEXT NOT NULL,
  question_text TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('playful', 'deep', 'debate')),
  user_a_answered BOOLEAN NOT NULL DEFAULT FALSE,
  user_b_answered BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chat_prompts_pair CHECK (user_a_id < user_b_id),
  CONSTRAINT chat_prompts_creator CHECK (created_by = user_a_id OR created_by = user_b_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_prompts_match ON chat_prompts (match_id, created_at DESC);

ALTER TABLE chat_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_prompts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_prompts_select ON chat_prompts;
CREATE POLICY chat_prompts_select ON chat_prompts FOR SELECT USING (
  app_rls_bypass()
  OR user_a_id = app_current_user_id()
  OR user_b_id = app_current_user_id()
);

DROP POLICY IF EXISTS chat_prompts_insert ON chat_prompts;
CREATE POLICY chat_prompts_insert ON chat_prompts FOR INSERT WITH CHECK (
  app_rls_bypass()
  OR (
    created_by = app_current_user_id()
    AND (user_a_id = app_current_user_id() OR user_b_id = app_current_user_id())
  )
);

DROP POLICY IF EXISTS chat_prompts_update ON chat_prompts;
CREATE POLICY chat_prompts_update ON chat_prompts FOR UPDATE USING (
  app_rls_bypass()
  OR user_a_id = app_current_user_id()
  OR user_b_id = app_current_user_id()
) WITH CHECK (
  app_rls_bypass()
  OR (
    user_a_id = app_current_user_id()
    OR user_b_id = app_current_user_id()
  )
);

DROP POLICY IF EXISTS chat_prompts_delete ON chat_prompts;
CREATE POLICY chat_prompts_delete ON chat_prompts FOR DELETE USING (
  app_rls_bypass()
);
