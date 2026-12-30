-- Isolated Type Radar profiles. Does not alter the users table.

CREATE TABLE IF NOT EXISTS radar_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  ghost_mode BOOLEAN NOT NULL DEFAULT FALSE,
  gender TEXT NOT NULL DEFAULT '',
  looking_for_gender TEXT NOT NULL DEFAULT 'anyone',
  height_cm INTEGER,
  hair_color TEXT NOT NULL DEFAULT '',
  body_type TEXT NOT NULL DEFAULT '',
  looking_height_min INTEGER,
  looking_height_max INTEGER,
  looking_hair_colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  looking_body_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,
  location_updated_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_radar_profiles_opted_in ON radar_profiles(opted_in, ghost_mode);

ALTER TABLE radar_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE radar_profiles FORCE ROW LEVEL SECURITY;
