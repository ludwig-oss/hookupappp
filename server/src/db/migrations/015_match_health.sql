-- Dating health bar and persistent alarm reminder state.

CREATE TABLE IF NOT EXISTS match_health_state (
  user_id TEXT PRIMARY KEY,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  vibrate_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  snooze_until TIMESTAMPTZ,
  alarm_off BOOLEAN NOT NULL DEFAULT FALSE,
  last_alarm_at TIMESTAMPTZ,
  last_push_at TIMESTAMPTZ,
  simulated_idle_since TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
