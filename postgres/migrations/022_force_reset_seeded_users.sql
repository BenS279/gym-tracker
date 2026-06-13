-- One-time dev hygiene (022): originally forced password reset on seeded dev/ben accounts.
-- Re-running db:migrate must NOT toggle must_reset_password — that broke admin login
-- after every migrate when username is still `dev`.
BEGIN;
COMMIT;
