-- Optional local dev test users (passwords: dev123 / ben123)
-- Run: npm run db:seed-dev
-- Do NOT run this on production — use: npm run db:create-user

BEGIN;

INSERT INTO users (id, username, display_name, password_hash, role) VALUES
(
  'dev',
  'dev',
  'Dev User',
  'd15d5bd74d28b9bbbbb0f94786097115:11fab5607296d9a560dec828eb2875170cdad7f72c4374bb296ef9f3ef8d7ac685c5ad8b9cf5c325ef51c86dcb2b05af62228ce429f1d277298c0744f9566d65',
  'admin'
),
(
  'ben',
  'ben',
  'Ben',
  '7cb769095eeaf9ffc257220341f2fe66:a75d1b618c28e92759afe186019289407f0989b4f4caedff213c86c77df2eb1da8949afb01e2d06056f2b7ddcf4198a56cf8d331b92ecf492302ef34eca97304'
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name,
  password_hash = EXCLUDED.password_hash,
  updated_at = NOW();

COMMIT;
