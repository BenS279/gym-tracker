-- Pending member foods live in ingredient_catalog until approved (visible only to submitter).

ALTER TABLE ingredient_catalog
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(16) NOT NULL DEFAULT 'approved';

ALTER TABLE ingredient_catalog
  ADD COLUMN IF NOT EXISTS submitted_by_user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL;

UPDATE ingredient_catalog SET approval_status = 'approved' WHERE approval_status IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ingredient_catalog_approval_status_check'
  ) THEN
    ALTER TABLE ingredient_catalog
      ADD CONSTRAINT ingredient_catalog_approval_status_check
      CHECK (approval_status IN ('approved', 'pending', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ingredient_catalog_approval_status
  ON ingredient_catalog (approval_status);
