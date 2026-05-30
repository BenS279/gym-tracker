-- Select your database in phpMyAdmin first, or run this line:
USE gym_tracker;

CREATE TABLE IF NOT EXISTS daily_log (
  user_id VARCHAR(64) NOT NULL,
  date DATE NOT NULL,
  weight_kg DECIMAL(6,2) NULL,
  steps INT NULL,
  cardio_calories DECIMAL(8,2) NULL,
  trained_today TINYINT(1) NULL,
  offplan_meal VARCHAR(255) NULL,
  daily_energy TINYINT NULL,
  notes TEXT NULL,
  custom_fields_json LONGTEXT NULL,
  submitted_at DATETIME NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Run once if daily_log already exists without the new columns:
-- ALTER TABLE daily_log MODIFY COLUMN offplan_meal VARCHAR(255) NULL;
-- ALTER TABLE daily_log ADD COLUMN daily_energy TINYINT NULL AFTER offplan_meal;
-- ALTER TABLE daily_log ADD COLUMN notes TEXT NULL AFTER daily_energy;
-- ALTER TABLE daily_log ADD COLUMN custom_fields_json LONGTEXT NULL AFTER notes;
-- ALTER TABLE daily_log ADD COLUMN submitted_at DATETIME NULL AFTER custom_fields_json;

CREATE TABLE IF NOT EXISTS training_day_meals (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  meals_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ingredient_catalog (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  kcal_per_100g DECIMAL(8,2) NOT NULL DEFAULT 0,
  protein_per_100g DECIMAL(8,2) NOT NULL DEFAULT 0,
  carbs_per_100g DECIMAL(8,2) NOT NULL DEFAULT 0,
  fat_per_100g DECIMAL(8,2) NOT NULL DEFAULT 0,
  track_mode VARCHAR(8) NOT NULL DEFAULT 'grams',
  grams_per_item DECIMAL(8,2) NULL,
  item_label VARCHAR(40) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Run once if ingredient_catalog already exists without serving columns:
-- ALTER TABLE ingredient_catalog ADD COLUMN track_mode VARCHAR(8) NOT NULL DEFAULT 'grams' AFTER fat_per_100g;
-- ALTER TABLE ingredient_catalog ADD COLUMN grams_per_item DECIMAL(8,2) NULL AFTER track_mode;
-- ALTER TABLE ingredient_catalog ADD COLUMN item_label VARCHAR(40) NULL AFTER grams_per_item;

-- Optional: drop legacy reference columns if they were added by an older version:
-- ALTER TABLE ingredient_catalog DROP COLUMN ref_product_name, DROP COLUMN ref_source_url, DROP COLUMN ref_source_label, DROP COLUMN ref_source, DROP COLUMN ref_fat_per_100g, DROP COLUMN ref_carbs_per_100g, DROP COLUMN ref_protein_per_100g, DROP COLUMN ref_kcal_per_100g;

INSERT INTO ingredient_catalog (name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g) VALUES
('Quaker Rolled Oats', 389, 16.9, 66.3, 6.9),
('Per4m Protein Powder', 390, 78, 8, 6),
('Tesco Clear Honey', 304, 0.3, 82.4, 0),
('Almond Milk', 13, 0.4, 0.3, 1.1),
('Lindt 70% Dark Chocolate', 579, 7.8, 45.9, 42.6),
('Chicken Breast', 165, 31, 0, 3.6),
('White Rice (Cooked)', 130, 2.7, 28.2, 0.3),
('Greek Yogurt 0%', 59, 10.3, 3.6, 0.4),
('Banana', 89, 1.1, 22.8, 0.3),
('Egg (Whole)', 143, 12.6, 0.7, 9.5),
('Egg Whites', 52, 10.9, 0.7, 0.2),
('Peanut Butter', 588, 25, 20, 50)
ON DUPLICATE KEY UPDATE
  kcal_per_100g = VALUES(kcal_per_100g),
  protein_per_100g = VALUES(protein_per_100g),
  carbs_per_100g = VALUES(carbs_per_100g),
  fat_per_100g = VALUES(fat_per_100g);

CREATE TABLE IF NOT EXISTS supplements (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  supplements_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS check_in_form (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  fields_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cardio_targets (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  targets_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_theme (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  theme_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS coaching_roadmap (
  user_id VARCHAR(64) NOT NULL PRIMARY KEY,
  roadmap_json LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

