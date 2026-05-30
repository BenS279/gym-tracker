<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/cors.php';
gym_tracker_handle_cors();

require_once __DIR__ . '/config.php';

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

function validNumber(mixed $value): float {
    if (!is_numeric($value)) {
        respond(400, ['error' => 'Invalid numeric value in meals payload.']);
    }
    $n = (float)$value;
    if (!is_finite($n) || $n < 0) {
        respond(400, ['error' => 'Invalid non-negative number in meals payload.']);
    }
    return $n;
}

function sanitizeMeals(array $meals): array {
    if (count($meals) !== 5) {
        respond(400, ['error' => 'Exactly 5 meals are required.']);
    }

    $out = [];
    foreach ($meals as $idx => $meal) {
        if (!is_array($meal)) {
            respond(400, ['error' => 'Each meal must be an object.']);
        }

        $name = isset($meal['name']) ? trim((string)$meal['name']) : '';
        if ($name === '') $name = 'Meal ' . ($idx + 1);
        if (strlen($name) > 80) $name = substr($name, 0, 80);

        $rows = $meal['rows'] ?? null;
        if (!is_array($rows)) {
            respond(400, ['error' => 'Each meal must include rows array.']);
        }

        $cleanRows = [];
        foreach ($rows as $row) {
            if (!is_array($row)) continue;
            $ingredientId = isset($row['ingredientId']) ? (int)$row['ingredientId'] : 0;
            $weightGrams = isset($row['weightGrams']) ? validNumber($row['weightGrams']) : 0.0;
            if ($ingredientId <= 0 || $weightGrams <= 0) continue;

            $cleanRows[] = [
                'ingredientId' => $ingredientId,
                'weightGrams' => $weightGrams,
            ];
        }

        $out[] = [
            'name' => $name,
            'rows' => array_values($cleanRows),
        ];
    }

    return $out;
}

try {
    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (Throwable $e) {
    respond(500, ['error' => 'Database connection failed.']);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT meals_json FROM training_day_meals WHERE user_id = :user_id LIMIT 1'
    );
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['meals' => null]);
    }

    $decoded = json_decode((string)$row['meals_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['meals' => null]);
    }
    respond(200, ['meals' => $decoded]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $meals = $body['meals'] ?? null;
    if (!is_array($meals)) {
        respond(400, ['error' => 'meals must be an array.']);
    }
    $meals = sanitizeMeals($meals);

    // Validate ingredient ids exist in catalog.
    $ingredientIds = [];
    foreach ($meals as $meal) {
        foreach ($meal['rows'] as $row) {
            $ingredientIds[(int)$row['ingredientId']] = true;
        }
    }
    if (count($ingredientIds) > 0) {
        $placeholders = implode(',', array_fill(0, count($ingredientIds), '?'));
        $stmtCheck = $pdo->prepare("SELECT id FROM ingredient_catalog WHERE id IN ($placeholders)");
        $stmtCheck->execute(array_keys($ingredientIds));
        $valid = $stmtCheck->fetchAll(PDO::FETCH_COLUMN);
        $validMap = [];
        foreach ($valid as $id) $validMap[(int)$id] = true;
        foreach (array_keys($ingredientIds) as $id) {
            if (!isset($validMap[(int)$id])) {
                respond(400, ['error' => 'Invalid ingredient selected in one or more rows.']);
            }
        }
    }

    $json = json_encode($meals, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(400, ['error' => 'Could not encode meals.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO training_day_meals (user_id, meals_json, updated_at)
         VALUES (:user_id, :meals_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           meals_json = VALUES(meals_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'meals_json' => $json,
    ]);

    require_once __DIR__ . '/roadmap-meal-sync.php';
    syncTrainingMealsToCoachingRoadmap($pdo, $userId, $meals);

    respond(200, ['meals' => $meals]);
}

respond(405, ['error' => 'Method not allowed.']);

