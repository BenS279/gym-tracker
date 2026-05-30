-- Run once as the PostgreSQL superuser (postgres).
-- Open "SQL Shell (psql)" from the Start menu, connect as postgres, then:
--   \i C:/xampp/htdocs/gym-tracker-app/postgres/init-db.sql
--
-- Or paste these lines:

CREATE ROLE gym WITH LOGIN PASSWORD 'gym';
CREATE DATABASE gym_tracker OWNER gym;
GRANT ALL PRIVILEGES ON DATABASE gym_tracker TO gym;

-- If role/db already exist, skip the lines that error, then run schema.sql as gym:
--   \c gym_tracker gym
--   \i C:/xampp/htdocs/gym-tracker-app/postgres/schema.sql
