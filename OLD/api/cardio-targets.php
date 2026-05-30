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

function defaultTargets(): array {
    return [
        'stepsTarget' => 10000,
        'cardioCalories' => 200,
        'cardioSessions' => 4,
    ];
}

function sanitizeTargets(array $body): array {
    $defaults = defaultTargets();

    $steps = $body['stepsTarget'] ?? $defaults['stepsTarget'];
    $calories = $body['cardioCalories'] ?? $defaults['cardioCalories'];
    $sessions = $body['cardioSessions'] ?? $defaults['cardioSessions'];

    if (!is_numeric($steps) || (int)$steps < 0) {
        respond(400, ['error' => 'stepsTarget must be >= 0.']);
    }
    if (!is_numeric($calories) || (int)$calories < 0) {
        respond(400, ['error' => 'cardioCalories must be >= 0.']);
    }
    if (!is_numeric($sessions) || (int)$sessions < 0) {
        respond(400, ['error' => 'cardioSessions must be >= 0.']);
    }

    return [
        'stepsTarget' => (int)$steps,
        'cardioCalories' => (int)$calories,
        'cardioSessions' => (int)$sessions,
    ];
}

function ensureCardioTargetsTable(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS cardio_targets (
            user_id VARCHAR(64) NOT NULL PRIMARY KEY,
            targets_json LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

try {
    $pdo = gym_tracker_pdo();
    ensureCardioTargetsTable($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT targets_json FROM cardio_targets WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['targets' => defaultTargets()]);
    }

    $decoded = json_decode((string)$row['targets_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['targets' => defaultTargets()]);
    }

    respond(200, ['targets' => sanitizeTargets($decoded)]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $targets = sanitizeTargets($body);
    $json = json_encode($targets, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(500, ['error' => 'Could not encode targets.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO cardio_targets (user_id, targets_json, updated_at)
         VALUES (:user_id, :targets_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           targets_json = VALUES(targets_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'targets_json' => $json,
    ]);

    require_once __DIR__ . '/roadmap-meal-sync.php';
    syncCardioTargetsToCoachingRoadmap($pdo, $userId, $targets);

    respond(200, ['targets' => $targets]);
}

respond(405, ['error' => 'Method not allowed.']);
