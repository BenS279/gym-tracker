/**
 * One-time migration: copy data from XAMPP MySQL (gym_tracker) into PostgreSQL.
 *
 * Prerequisites:
 * - XAMPP MySQL running with your existing data
 * - Docker Postgres running (port 5433)
 *
 * Usage:
 *   cd server
 *   npm run migrate
 */
import "dotenv/config";
import mysql from "mysql2/promise";
import pg from "pg";

const DEFAULT_USER = process.env.DEFAULT_USER_ID ?? "default";
const MYSQL_URL =
  process.env.MYSQL_URL ?? "mysql://gym:gym@127.0.0.1:3306/gym_tracker";
const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://gym:gym@127.0.0.1:5433/gym_tracker";

function parseMysqlUrl(url: string) {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 3306),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""),
  };
}

async function main() {
  console.log("Gym Tracker — MySQL → PostgreSQL migration");
  console.log(`MySQL:      ${MYSQL_URL.replace(/:([^:@/]+)@/, ":***@")}`);
  console.log(`PostgreSQL: ${DATABASE_URL.replace(/:([^:@/]+)@/, ":***@")}`);
  console.log("");

  const mysqlConfig = parseMysqlUrl(MYSQL_URL);
  let mysqlConn: mysql.Connection;
  try {
    mysqlConn = await mysql.createConnection(mysqlConfig);
    await mysqlConn.ping();
    console.log("OK  Connected to MySQL");
  } catch (err) {
    console.error("FAIL Could not connect to MySQL. Is XAMPP running?");
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }

  const pgPool = new pg.Pool({ connectionString: DATABASE_URL });
  try {
    await pgPool.query("SELECT 1");
    console.log("OK  Connected to PostgreSQL");
  } catch (err) {
    console.error("FAIL Could not connect to PostgreSQL. Run: docker compose up -d postgres");
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }

  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");

    // --- ingredient_catalog (preserve IDs) ---
    const [ingRows] = await mysqlConn.query<mysql.RowDataPacket[]>(
      `SELECT id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
              track_mode, grams_per_item, item_label
       FROM ingredient_catalog ORDER BY id`
    );
    for (const row of ingRows) {
      await client.query(
        `INSERT INTO ingredient_catalog (
           id, name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
           track_mode, grams_per_item, item_label, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           kcal_per_100g = EXCLUDED.kcal_per_100g,
           protein_per_100g = EXCLUDED.protein_per_100g,
           carbs_per_100g = EXCLUDED.carbs_per_100g,
           fat_per_100g = EXCLUDED.fat_per_100g,
           track_mode = EXCLUDED.track_mode,
           grams_per_item = EXCLUDED.grams_per_item,
           item_label = EXCLUDED.item_label,
           updated_at = NOW()`,
        [
          row.id,
          row.name,
          row.kcal_per_100g,
          row.protein_per_100g,
          row.carbs_per_100g,
          row.fat_per_100g,
          row.track_mode ?? "grams",
          row.grams_per_item,
          row.item_label,
        ]
      );
    }
    if (ingRows.length > 0) {
      await client.query(
        `SELECT setval(
           pg_get_serial_sequence('ingredient_catalog', 'id'),
           (SELECT COALESCE(MAX(id), 1) FROM ingredient_catalog)
         )`
      );
    }
    console.log(`OK  ingredient_catalog: ${ingRows.length} rows`);

    // --- daily_log ---
    const [logRows] = await mysqlConn.query<mysql.RowDataPacket[]>(
      `SELECT user_id, DATE_FORMAT(date, '%Y-%m-%d') AS date, weight_kg, steps, cardio_calories, trained_today,
              offplan_meal, daily_energy, notes, custom_fields_json, submitted_at
       FROM daily_log`
    );
    for (const row of logRows) {
      let customJson = "{}";
      if (row.custom_fields_json) {
        try {
          JSON.parse(String(row.custom_fields_json));
          customJson = String(row.custom_fields_json);
        } catch {
          customJson = "{}";
        }
      }
      await client.query(
        `INSERT INTO daily_log (
           user_id, date, weight_kg, steps, cardio_calories, trained_today,
           offplan_meal, daily_energy, notes, custom_fields_json, submitted_at, updated_at
         ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, NOW())
         ON CONFLICT (user_id, date) DO UPDATE SET
           weight_kg = EXCLUDED.weight_kg,
           steps = EXCLUDED.steps,
           cardio_calories = EXCLUDED.cardio_calories,
           trained_today = EXCLUDED.trained_today,
           offplan_meal = EXCLUDED.offplan_meal,
           daily_energy = EXCLUDED.daily_energy,
           notes = EXCLUDED.notes,
           custom_fields_json = EXCLUDED.custom_fields_json,
           submitted_at = EXCLUDED.submitted_at,
           updated_at = NOW()`,
        [
          row.user_id ?? DEFAULT_USER,
          String(row.date).slice(0, 10),
          row.weight_kg,
          row.steps,
          row.cardio_calories,
          row.trained_today == null ? null : Number(row.trained_today) === 1,
          row.offplan_meal,
          row.daily_energy,
          row.notes,
          customJson,
          row.submitted_at,
        ]
      );
    }
    console.log(`OK  daily_log: ${logRows.length} rows`);

    async function migrateUserJson(
      table: string,
      column: string,
      mysqlTable: string,
      emptyDefault: unknown
    ) {
      const [rows] = await mysqlConn.query<mysql.RowDataPacket[]>(
        `SELECT user_id, ${column} AS payload FROM ${mysqlTable}`
      );
      for (const row of rows) {
        let payload: unknown = row.payload;
        if (typeof payload === "string") {
          try {
            payload = JSON.parse(payload);
          } catch {
            payload = emptyDefault;
          }
        }
        if (payload == null) {
          payload = emptyDefault;
        }
        await client.query(
          `INSERT INTO ${table} (user_id, ${column}, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             ${column} = EXCLUDED.${column},
             updated_at = NOW()`,
          [row.user_id ?? DEFAULT_USER, JSON.stringify(payload)]
        );
      }
      console.log(`OK  ${table}: ${rows.length} rows`);
    }

    await migrateUserJson("training_day_meals", "meals_json", "training_day_meals", []);
    await migrateUserJson("supplements", "supplements_json", "supplements", []);
    await migrateUserJson("check_in_form", "fields_json", "check_in_form", []);
    await migrateUserJson("cardio_targets", "targets_json", "cardio_targets", {});
    await migrateUserJson("app_theme", "theme_json", "app_theme", {});
    await migrateUserJson("coaching_roadmap", "roadmap_json", "coaching_roadmap", {});

    await client.query("COMMIT");
    console.log("");
    console.log("Migration complete.");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Migration failed:", err);
    process.exit(1);
  } finally {
    client.release();
    await mysqlConn.end();
    await pgPool.end();
  }
}

main();
