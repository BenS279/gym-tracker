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

function isValidDate(string $date): bool {
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) === 1;
}

function mondayOnOrBefore(string $date): string {
    $dt = new DateTimeImmutable($date);
    $day = (int)$dt->format('N');
    if ($day !== 1) {
        $dt = $dt->modify('-' . ($day - 1) . ' days');
    }
    return $dt->format('Y-m-d');
}

function defaultRoadmap(): array {
    return [
        'startDate' => mondayOnOrBefore(gmdate('Y-m-d')),
        'weekCount' => 52,
        'weeks' => [],
    ];
}

function sanitizeMacroTotals(?array $item): ?array {
    if ($item === null || !is_array($item)) {
        return null;
    }
    $keys = ['calories', 'protein', 'carbs', 'fat'];
    $out = [];
    foreach ($keys as $key) {
        if (!isset($item[$key]) || !is_numeric($item[$key])) {
            return null;
        }
        $n = (float)$item[$key];
        if (!is_finite($n) || $n < 0) {
            return null;
        }
        $out[$key] = round($n, 2);
    }
    return $out;
}

function sanitizeTargetsSnapshot(?array $item): ?array {
    if ($item === null || !is_array($item)) {
        return null;
    }
    $capturedAt = trim((string)($item['capturedAt'] ?? ''));
    if ($capturedAt === '' || !isValidDate($capturedAt)) {
        return null;
    }

    $keys = ['stepsTarget', 'cardioCalories', 'cardioSessions'];
    $out = ['capturedAt' => $capturedAt];
    foreach ($keys as $key) {
        if (!isset($item[$key]) || !is_numeric($item[$key])) {
            return null;
        }
        $n = (int)$item[$key];
        if ($n < 0) {
            return null;
        }
        $out[$key] = $n;
    }

    $updatedAt = trim((string)($item['updatedAt'] ?? ''));
    if ($updatedAt !== '' && isValidDate($updatedAt)) {
        $out['updatedAt'] = $updatedAt;
    }

    return $out;
}

function sanitizeMealSnapshot(?array $item): ?array {
    if ($item === null || !is_array($item)) {
        return null;
    }
    $capturedAt = trim((string)($item['capturedAt'] ?? ''));
    if ($capturedAt === '' || !isValidDate($capturedAt)) {
        return null;
    }
    $training = sanitizeMacroTotals($item['training'] ?? null);
    if ($training === null) {
        return null;
    }
    $rest = sanitizeMacroTotals($item['rest'] ?? null);

    $out = [
        'capturedAt' => $capturedAt,
        'training' => $training,
        'rest' => $rest,
    ];

    $updatedAt = trim((string)($item['updatedAt'] ?? ''));
    if ($updatedAt !== '' && isValidDate($updatedAt)) {
        $out['updatedAt'] = $updatedAt;
    }

    return $out;
}

function sanitizeWeekEntry(array $item): array {
    $phase = ($item['phase'] ?? '') === 'muscle_gain' ? 'muscle_gain' : 'fat_loss';
    $trainingDays = isset($item['trainingDays']) && is_numeric($item['trainingDays'])
        ? (int)$item['trainingDays']
        : 5;
    if ($trainingDays < 0) $trainingDays = 0;
    if ($trainingDays > 7) $trainingDays = 7;
    $notes = isset($item['notes']) ? substr(trim((string)$item['notes']), 0, 500) : '';

    $out = [
        'phase' => $phase,
        'trainingDays' => $trainingDays,
        'notes' => $notes,
    ];

    $snapshot = sanitizeMealSnapshot($item['mealSnapshot'] ?? null);
    if ($snapshot !== null) {
        $out['mealSnapshot'] = $snapshot;
    }

    $targetsSnapshot = sanitizeTargetsSnapshot($item['targetsSnapshot'] ?? null);
    if ($targetsSnapshot !== null) {
        $out['targetsSnapshot'] = $targetsSnapshot;
    }

    return $out;
}

function sanitizeRoadmap(array $body): array {
    $startDate = trim((string)($body['startDate'] ?? ''));
    if ($startDate === '' || !isValidDate($startDate)) {
        respond(400, ['error' => 'startDate must be YYYY-MM-DD.']);
    }
    $startDate = mondayOnOrBefore($startDate);

    $weekCount = isset($body['weekCount']) && is_numeric($body['weekCount'])
        ? (int)$body['weekCount']
        : 52;
    if ($weekCount < 4) $weekCount = 4;
    if ($weekCount > 104) $weekCount = 104;

    $weeksIn = $body['weeks'] ?? [];
    if (!is_array($weeksIn)) {
        respond(400, ['error' => 'weeks must be an object.']);
    }

    $weeks = [];
    foreach ($weeksIn as $key => $item) {
        $weekStart = trim((string)$key);
        if (!isValidDate($weekStart)) {
            continue;
        }
        if (!is_array($item)) {
            continue;
        }
        $weeks[$weekStart] = sanitizeWeekEntry($item);
    }

    return [
        'startDate' => $startDate,
        'weekCount' => $weekCount,
        'weeks' => $weeks,
    ];
}

function ensureCoachingRoadmapTable(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS coaching_roadmap (
            user_id VARCHAR(64) NOT NULL PRIMARY KEY,
            roadmap_json LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

try {
    $pdo = gym_tracker_pdo();
    ensureCoachingRoadmapTable($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT roadmap_json FROM coaching_roadmap WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['roadmap' => defaultRoadmap()]);
    }

    $decoded = json_decode((string)$row['roadmap_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['roadmap' => defaultRoadmap()]);
    }

    respond(200, ['roadmap' => sanitizeRoadmap($decoded)]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $roadmap = sanitizeRoadmap($body);
    $json = json_encode($roadmap, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(500, ['error' => 'Could not encode roadmap.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO coaching_roadmap (user_id, roadmap_json, updated_at)
         VALUES (:user_id, :roadmap_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           roadmap_json = VALUES(roadmap_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'roadmap_json' => $json,
    ]);

    respond(200, ['roadmap' => $roadmap]);
}

respond(405, ['error' => 'Method not allowed.']);
