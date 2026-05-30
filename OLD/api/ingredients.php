<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/cors.php';
gym_tracker_handle_cors();

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';

function respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function parseJsonBody(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') return [];
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        respond(400, ['error' => 'Invalid JSON body.']);
    }
    return $decoded;
}

function macroValue(array $body, string $key): float {
    if (!isset($body[$key]) || !is_numeric($body[$key])) {
        respond(400, ['error' => "Invalid {$key}. Must be a number >= 0."]);
    }
    $n = (float)$body[$key];
    if (!is_finite($n) || $n < 0) {
        respond(400, ['error' => "Invalid {$key}. Must be >= 0."]);
    }
    return $n;
}

function columnExists(PDO $pdo, string $column): bool {
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.columns
         WHERE table_schema = :db AND table_name = :table AND column_name = :column'
    );
    $stmt->execute(['db' => DB_NAME, 'table' => 'ingredient_catalog', 'column' => $column]);
    return (int)$stmt->fetchColumn() > 0;
}

function ensureServingColumns(PDO $pdo): void {
    if (!columnExists($pdo, 'track_mode')) {
        $pdo->exec(
            "ALTER TABLE ingredient_catalog
             ADD COLUMN track_mode VARCHAR(8) NOT NULL DEFAULT 'grams' AFTER fat_per_100g"
        );
    }
    if (!columnExists($pdo, 'grams_per_item')) {
        $pdo->exec(
            'ALTER TABLE ingredient_catalog
             ADD COLUMN grams_per_item DECIMAL(8,2) NULL AFTER track_mode'
        );
    }
    if (!columnExists($pdo, 'item_label')) {
        $pdo->exec(
            'ALTER TABLE ingredient_catalog
             ADD COLUMN item_label VARCHAR(40) NULL AFTER grams_per_item'
        );
    }
}

function mapServingFields(array $body): array {
    $trackMode = ($body['trackMode'] ?? 'grams') === 'items' ? 'items' : 'grams';
    $gramsPerItem = isset($body['gramsPerItem']) && is_numeric($body['gramsPerItem'])
        ? (float)$body['gramsPerItem']
        : null;
    $itemLabel = isset($body['itemLabel']) ? trim((string)$body['itemLabel']) : '';

    if ($trackMode !== 'items') {
        return [
            'trackMode' => 'grams',
            'gramsPerItem' => null,
            'itemLabel' => null,
        ];
    }

    if ($gramsPerItem === null || $gramsPerItem <= 0) {
        respond(400, ['error' => 'gramsPerItem must be > 0 when tracking by items.']);
    }

    if ($itemLabel === '') {
        $itemLabel = 'item';
    }
    if (strlen($itemLabel) > 40) {
        $itemLabel = substr($itemLabel, 0, 40);
    }

    return [
        'trackMode' => 'items',
        'gramsPerItem' => $gramsPerItem,
        'itemLabel' => $itemLabel,
    ];
}

function normalizeIngredientRow(array $row): array {
    if (($row['trackMode'] ?? 'grams') !== 'items') {
        $row['trackMode'] = 'grams';
        $row['gramsPerItem'] = null;
        $row['itemLabel'] = null;
    } else {
        $row['gramsPerItem'] = isset($row['gramsPerItem']) ? (float)$row['gramsPerItem'] : null;
        $row['itemLabel'] = isset($row['itemLabel']) ? (string)$row['itemLabel'] : 'item';
    }
    return $row;
}

function ingredientSelectSql(): string {
    return "SELECT id, name, kcal_per_100g AS kcalPer100g, protein_per_100g AS proteinPer100g,
            carbs_per_100g AS carbsPer100g, fat_per_100g AS fatPer100g,
            track_mode AS trackMode, grams_per_item AS gramsPerItem, item_label AS itemLabel";
}

function fetchIngredients(PDO $pdo): array {
    $stmt = $pdo->query(
        ingredientSelectSql() . "
         FROM ingredient_catalog
         ORDER BY name ASC"
    );
    $rows = $stmt->fetchAll();
    foreach ($rows as &$row) {
        $row = normalizeIngredientRow($row);
    }
    unset($row);
    return $rows;
}

function fetchIngredientById(PDO $pdo, int $id): ?array {
    $stmt = $pdo->prepare(
        ingredientSelectSql() . "
         FROM ingredient_catalog
         WHERE id = :id
         LIMIT 1"
    );
    $stmt->execute(['id' => $id]);
    $row = $stmt->fetch();
    if ($row === false) {
        return null;
    }
    return normalizeIngredientRow($row);
}

function sanitizeFoodPayload(array $body, bool $requireId): array {
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    if ($requireId && $id <= 0) {
        respond(400, ['error' => 'Valid food id is required.']);
    }

    $name = trim((string)($body['name'] ?? ''));
    if ($name === '') {
        respond(400, ['error' => 'Food name is required.']);
    }
    if (strlen($name) > 120) {
        $name = substr($name, 0, 120);
    }

    $serving = mapServingFields($body);

    return [
        'id' => $id,
        'name' => $name,
        'kcalPer100g' => macroValue($body, 'kcalPer100g'),
        'proteinPer100g' => macroValue($body, 'proteinPer100g'),
        'carbsPer100g' => macroValue($body, 'carbsPer100g'),
        'fatPer100g' => macroValue($body, 'fatPer100g'),
        'trackMode' => $serving['trackMode'],
        'gramsPerItem' => $serving['gramsPerItem'],
        'itemLabel' => $serving['itemLabel'],
    ];
}

function ingredientUsedInMeals(PDO $pdo, int $ingredientId): bool {
    $stmt = $pdo->prepare('SELECT meals_json FROM training_day_meals WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => DEFAULT_USER_ID]);
    $row = $stmt->fetch();
    if ($row === false) {
        return false;
    }

    $meals = json_decode((string)$row['meals_json'], true);
    if (!is_array($meals)) {
        return false;
    }

    foreach ($meals as $meal) {
        if (!is_array($meal) || !isset($meal['rows']) || !is_array($meal['rows'])) {
            continue;
        }
        foreach ($meal['rows'] as $mealRow) {
            if (!is_array($mealRow)) {
                continue;
            }
            if ((int)($mealRow['ingredientId'] ?? 0) === $ingredientId) {
                return true;
            }
        }
    }

    return false;
}

try {
    $pdo = gym_tracker_pdo();
} catch (Throwable $e) {
    respond(500, [
        'error' => 'Database connection failed.',
        'hint' => 'Check api/config.php and that MySQL is running in XAMPP.',
        'detail' => gym_tracker_db_error_message($e),
    ]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    $tableCheck = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.tables
         WHERE table_schema = :db AND table_name = :table'
    );
    $tableCheck->execute(['db' => DB_NAME, 'table' => 'ingredient_catalog']);
    if ((int)$tableCheck->fetchColumn() === 0) {
        respond(500, [
            'error' => 'Table ingredient_catalog is missing.',
            'hint' => 'In phpMyAdmin, select database gym_tracker, then import api/schema.sql.',
        ]);
    }
    ensureServingColumns($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => 'Could not verify ingredient table.', 'detail' => gym_tracker_db_error_message($e)]);
}

if ($method === 'GET') {
    try {
        respond(200, ['ingredients' => fetchIngredients($pdo)]);
    } catch (Throwable $e) {
        respond(500, ['error' => 'Could not load ingredients.', 'detail' => gym_tracker_db_error_message($e)]);
    }
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $food = sanitizeFoodPayload($body, false);

    try {
        $stmt = $pdo->prepare(
            'INSERT INTO ingredient_catalog
             (name, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
              track_mode, grams_per_item, item_label)
             VALUES (:name, :kcal, :protein, :carbs, :fat,
                     :track_mode, :grams_per_item, :item_label)'
        );
        $stmt->execute([
            'name' => $food['name'],
            'kcal' => $food['kcalPer100g'],
            'protein' => $food['proteinPer100g'],
            'carbs' => $food['carbsPer100g'],
            'fat' => $food['fatPer100g'],
            'track_mode' => $food['trackMode'],
            'grams_per_item' => $food['gramsPerItem'],
            'item_label' => $food['itemLabel'],
        ]);
    } catch (PDOException $e) {
        if ((int)$e->errorInfo[1] === 1062) {
            respond(409, ['error' => 'That food name already exists in the database.']);
        }
        respond(500, ['error' => 'Could not add food.', 'detail' => gym_tracker_db_error_message($e)]);
    }

    $id = (int)$pdo->lastInsertId();
    $ingredient = fetchIngredientById($pdo, $id);
    respond(201, ['ingredient' => $ingredient]);
}

if ($method === 'PUT') {
    $body = parseJsonBody();
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    if ($id <= 0) {
        respond(400, ['error' => 'Valid food id is required.']);
    }

    $existing = fetchIngredientById($pdo, $id);
    if ($existing === null) {
        respond(404, ['error' => 'Food not found.']);
    }

    $food = sanitizeFoodPayload($body, true);

    try {
        $stmt = $pdo->prepare(
            'UPDATE ingredient_catalog
             SET name = :name,
                 kcal_per_100g = :kcal,
                 protein_per_100g = :protein,
                 carbs_per_100g = :carbs,
                 fat_per_100g = :fat,
                 track_mode = :track_mode,
                 grams_per_item = :grams_per_item,
                 item_label = :item_label
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $food['id'],
            'name' => $food['name'],
            'kcal' => $food['kcalPer100g'],
            'protein' => $food['proteinPer100g'],
            'carbs' => $food['carbsPer100g'],
            'fat' => $food['fatPer100g'],
            'track_mode' => $food['trackMode'],
            'grams_per_item' => $food['gramsPerItem'],
            'item_label' => $food['itemLabel'],
        ]);
    } catch (PDOException $e) {
        if ((int)$e->errorInfo[1] === 1062) {
            respond(409, ['error' => 'That food name already exists in the database.']);
        }
        respond(500, ['error' => 'Could not update food.', 'detail' => gym_tracker_db_error_message($e)]);
    }

    $ingredient = fetchIngredientById($pdo, $food['id']);
    respond(200, ['ingredient' => $ingredient]);
}

if ($method === 'DELETE') {
    $body = parseJsonBody();
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    if ($id <= 0) {
        $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    }
    if ($id <= 0) {
        respond(400, ['error' => 'Valid food id is required.']);
    }

    $existing = fetchIngredientById($pdo, $id);
    if ($existing === null) {
        respond(404, ['error' => 'Food not found.']);
    }

    if (ingredientUsedInMeals($pdo, $id)) {
        respond(409, [
            'error' => 'This food is used in a meal plan. Remove it from your meals before deleting.',
        ]);
    }

    try {
        $stmt = $pdo->prepare('DELETE FROM ingredient_catalog WHERE id = :id');
        $stmt->execute(['id' => $id]);
    } catch (Throwable $e) {
        respond(500, ['error' => 'Could not delete food.', 'detail' => gym_tracker_db_error_message($e)]);
    }

    respond(200, ['ok' => true, 'id' => $id]);
}

respond(405, ['error' => 'Method not allowed.']);
