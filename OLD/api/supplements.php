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

function sanitizeSupplements(array $items): array {
    if (!is_array($items)) {
        respond(400, ['error' => 'supplements must be an array.']);
    }

    $out = [];
    foreach ($items as $item) {
        if (!is_array($item)) {
            respond(400, ['error' => 'Each supplement must be an object.']);
        }

        $name = trim((string)($item['name'] ?? ''));
        $dosage = trim((string)($item['dosage'] ?? ''));
        $whenToTake = trim((string)($item['whenToTake'] ?? ''));

        if ($name === '' && $dosage === '' && $whenToTake === '') {
            continue;
        }
        if ($name === '') {
            respond(400, ['error' => 'Each supplement needs a name.']);
        }

        $out[] = [
            'name' => substr($name, 0, 120),
            'dosage' => substr($dosage, 0, 80),
            'whenToTake' => substr($whenToTake, 0, 120),
        ];
    }

    return $out;
}

try {
    $pdo = gym_tracker_pdo();
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT supplements_json FROM supplements WHERE user_id = :user_id LIMIT 1'
    );
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['supplements' => []]);
    }

    $decoded = json_decode((string)$row['supplements_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['supplements' => []]);
    }

    respond(200, ['supplements' => $decoded]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $supplements = sanitizeSupplements($body['supplements'] ?? []);

    $json = json_encode($supplements, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(400, ['error' => 'Could not encode supplements.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO supplements (user_id, supplements_json, updated_at)
         VALUES (:user_id, :supplements_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           supplements_json = VALUES(supplements_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'supplements_json' => $json,
    ]);

    respond(200, ['supplements' => $supplements]);
}

respond(405, ['error' => 'Method not allowed.']);
