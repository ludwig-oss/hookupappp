-- Isolated Live Scene dance pairs. Does not alter the users table.

CREATE TABLE IF NOT EXISTS dance_pairs (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_dance_pairs_a ON dance_pairs(user_a, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_dance_pairs_b ON dance_pairs(user_b, updated_at DESC);

CREATE TABLE IF NOT EXISTS dance_pair_locks (
  user_id TEXT PRIMARY KEY,
  misses INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dance_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE dance_pairs FORCE ROW LEVEL SECURITY;
ALTER TABLE dance_pair_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE dance_pair_locks FORCE ROW LEVEL SECURITY;
