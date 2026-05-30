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

function defaultTheme(): array {
    return [
        'mode' => 'light',
        'backgroundColor' => '',
        'buttonColor' => '',
    ];
}

function normalizeHex(?string $value): string {
    if ($value === null) {
        return '';
    }
    $trimmed = trim($value);
    if ($trimmed === '') {
        return '';
    }
    if (preg_match('/^#[0-9a-fA-F]{6}$/', $trimmed)) {
        return strtolower($trimmed);
    }
    if (preg_match('/^[0-9a-fA-F]{6}$/', $trimmed)) {
        return '#' . strtolower($trimmed);
    }
    return '';
}

function sanitizeTheme(array $body): array {
    $mode = ($body['mode'] ?? 'dark') === 'light' ? 'light' : 'dark';
    $backgroundRaw = isset($body['backgroundColor']) ? trim((string)$body['backgroundColor']) : '';
    $buttonRaw = isset($body['buttonColor']) ? trim((string)$body['buttonColor']) : '';
    $backgroundColor = normalizeHex($backgroundRaw);
    $buttonColor = normalizeHex($buttonRaw);

    if ($backgroundRaw !== '' && $backgroundColor === '') {
        respond(400, ['error' => 'backgroundColor must be a valid hex colour (e.g. #0b0f19).']);
    }
    if ($buttonRaw !== '' && $buttonColor === '') {
        respond(400, ['error' => 'buttonColor must be a valid hex colour (e.g. #3b82f6).']);
    }

    return [
        'mode' => $mode,
        'backgroundColor' => $backgroundColor,
        'buttonColor' => $buttonColor,
    ];
}

function ensureThemeTable(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS app_theme (
            user_id VARCHAR(64) NOT NULL PRIMARY KEY,
            theme_json LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

try {
    $pdo = gym_tracker_pdo();
    ensureThemeTable($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT theme_json FROM app_theme WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['theme' => defaultTheme()]);
    }

    $decoded = json_decode((string)$row['theme_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['theme' => defaultTheme()]);
    }

    respond(200, ['theme' => sanitizeTheme($decoded)]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $theme = sanitizeTheme($body);
    $json = json_encode($theme, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(500, ['error' => 'Could not encode theme settings.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO app_theme (user_id, theme_json, updated_at)
         VALUES (:user_id, :theme_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           theme_json = VALUES(theme_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'theme_json' => $json,
    ]);

    respond(200, ['theme' => $theme]);
}

respond(405, ['error' => 'Method not allowed.']);
