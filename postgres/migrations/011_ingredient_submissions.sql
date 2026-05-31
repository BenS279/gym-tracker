-- User-submitted foods awaiting admin approval before joining ingredient_catalog.

CREATE TABLE IF NOT EXISTS ingredient_submissions (
  id SERIAL PRIMARY KEY,
  submitted_by_user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  kcal_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  protein_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  carbs_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  fat_per_100g NUMERIC(8,2) NOT NULL DEFAULT 0,
  track_mode VARCHAR(8) NOT NULL DEFAULT 'grams',
  grams_per_item NUMERIC(8,2),
  item_label VARCHAR(40),
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  reviewed_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  rejection_reason VARCHAR(200),
  catalog_ingredient_id INTEGER REFERENCES ingredient_catalog(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ingredient_submissions_status_check CHECK (status IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_ingredient_submissions_status
  ON ingredient_submissions (status) WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_ingredient_submissions_user
  ON ingredient_submissions (submitted_by_user_id);
