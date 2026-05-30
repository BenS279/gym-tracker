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

function defaultFields(): array {
    return [
        ['key' => 'weightKg', 'type' => 'number', 'label' => 'Bodyweight (kg)', 'placeholder' => 'e.g. 83.4', 'enabled' => true, 'order' => 0],
        ['key' => 'steps', 'type' => 'number', 'label' => 'Steps', 'placeholder' => 'e.g. 9000', 'enabled' => true, 'order' => 1],
        ['key' => 'cardioCalories', 'type' => 'number', 'label' => 'Cardio completed (calories burned)', 'placeholder' => 'e.g. 250', 'enabled' => true, 'order' => 2],
        ['key' => 'trainedToday', 'type' => 'toggle', 'label' => 'Trained today?', 'placeholder' => '', 'enabled' => true, 'order' => 3],
        ['key' => 'offplanMeal', 'type' => 'text', 'label' => 'Offplan meal', 'placeholder' => 'e.g. Pizza with friends', 'enabled' => true, 'order' => 4],
        ['key' => 'dailyEnergy', 'type' => 'scale', 'label' => 'Daily energy (1-10)', 'placeholder' => 'Tap a number below', 'enabled' => true, 'order' => 5],
        ['key' => 'notes', 'type' => 'textarea', 'label' => 'Notes', 'placeholder' => 'Optional notes for the day', 'enabled' => true, 'order' => 6],
    ];
}

function isCustomFieldKey(string $key): bool {
    return preg_match('/^custom_[a-z0-9]{6,16}$/', $key) === 1;
}

function allowedCustomTypes(): array {
    return allowedFieldTypes();
}

function allowedFieldTypes(): array {
    return ['number', 'text', 'textarea', 'toggle', 'scale'];
}

function sanitizeBuiltinField(array $def, array $saved): array {
    $label = trim((string)($saved['label'] ?? $def['label']));
    if ($label === '') {
        $label = (string)$def['label'];
    }
    $placeholder = array_key_exists('placeholder', $saved)
        ? trim((string)$saved['placeholder'])
        : (string)$def['placeholder'];
    $enabled = !array_key_exists('enabled', $saved) || $saved['enabled'] !== false;
    $order = isset($saved['order']) && is_numeric($saved['order']) ? (int)$saved['order'] : (int)$def['order'];
    $type = trim((string)($saved['type'] ?? $def['type']));
    if (!in_array($type, allowedFieldTypes(), true)) {
        $type = (string)$def['type'];
    }

    return [
        'key' => $def['key'],
        'type' => $type,
        'label' => substr($label, 0, 120),
        'placeholder' => substr($placeholder, 0, 160),
        'enabled' => $enabled,
        'order' => $order,
    ];
}

function sanitizeCustomField(array $item): ?array {
    $key = trim((string)($item['key'] ?? ''));
    if (!isCustomFieldKey($key)) {
        return null;
    }

    $type = trim((string)($item['type'] ?? 'text'));
    if (!in_array($type, allowedCustomTypes(), true)) {
        $type = 'text';
    }

    $label = trim((string)($item['label'] ?? 'Custom field'));
    if ($label === '') {
        $label = 'Custom field';
    }

    $placeholder = array_key_exists('placeholder', $item)
        ? trim((string)$item['placeholder'])
        : '';
    $enabled = !array_key_exists('enabled', $item) || $item['enabled'] !== false;
    $order = isset($item['order']) && is_numeric($item['order']) ? (int)$item['order'] : 999;

    return [
        'key' => $key,
        'type' => $type,
        'label' => substr($label, 0, 120),
        'placeholder' => substr($placeholder, 0, 160),
        'enabled' => $enabled,
        'custom' => true,
        'order' => $order,
    ];
}

function sanitizeFields(array $items): array {
    if (!array_key_exists('fields', $items) || !is_array($items['fields'])) {
        respond(400, ['error' => 'fields must be an array.']);
    }

    $defaultsByKey = [];
    foreach (defaultFields() as $field) {
        $defaultsByKey[$field['key']] = $field;
    }

    $out = [];
    $customCount = 0;
    foreach ($items['fields'] as $item) {
        if (!is_array($item)) {
            respond(400, ['error' => 'Each field must be an object.']);
        }
        $key = trim((string)($item['key'] ?? ''));
        if ($key === '') {
            continue;
        }
        if (isset($defaultsByKey[$key])) {
            $out[] = sanitizeBuiltinField($defaultsByKey[$key], $item);
            continue;
        }
        $custom = sanitizeCustomField($item);
        if ($custom !== null) {
            $customCount++;
            $out[] = $custom;
        }
    }

    if ($customCount > 20) {
        respond(400, ['error' => 'Too many custom fields (max 20).']);
    }

    usort($out, static fn(array $a, array $b): int => $a['order'] <=> $b['order']);
    foreach ($out as $index => &$field) {
        $field['order'] = $index;
    }
    unset($field);

    return $out;
}

function ensureCheckInFormTable(PDO $pdo): void {
    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS check_in_form (
            user_id VARCHAR(64) NOT NULL PRIMARY KEY,
            fields_json LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );
}

try {
    $pdo = gym_tracker_pdo();
    ensureCheckInFormTable($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT fields_json FROM check_in_form WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();

    if ($row === false) {
        respond(200, ['fields' => defaultFields()]);
    }

    $decoded = json_decode((string)$row['fields_json'], true);
    if (!is_array($decoded)) {
        respond(200, ['fields' => defaultFields()]);
    }

    respond(200, ['fields' => sanitizeFields(['fields' => $decoded])]);
}

if ($method === 'POST') {
    $body = parseJsonBody();
    $fields = sanitizeFields($body);
    $json = json_encode($fields, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        respond(500, ['error' => 'Could not encode form settings.']);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO check_in_form (user_id, fields_json, updated_at)
         VALUES (:user_id, :fields_json, UTC_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           fields_json = VALUES(fields_json),
           updated_at = UTC_TIMESTAMP()'
    );
    $stmt->execute([
        'user_id' => $userId,
        'fields_json' => $json,
    ]);

    respond(200, ['fields' => $fields]);
}

respond(405, ['error' => 'Method not allowed.']);
