-- Force password reset for migration-seeded demo accounts if they still exist
BEGIN;

UPDATE users
SET must_reset_password = TRUE, updated_at = NOW()
WHERE username IN ('dev', 'ben')
  AND must_reset_password = FALSE;

COMMIT;
