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

function getDateParam(): ?string {
    if (!isset($_GET['date'])) return null;
    $date = trim((string)$_GET['date']);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        respond(400, ['error' => 'Invalid date format. Use YYYY-MM-DD.']);
    }
    return $date;
}

function isFutureDate(string $date): bool {
    return $date > getEffectiveTodayIso();
}

function getEffectiveTodayIso(): string {
    $header = trim((string)($_SERVER['HTTP_X_DEV_DATE'] ?? ''));
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $header) === 1) {
        return $header;
    }
    return (new DateTime('today'))->format('Y-m-d');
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

function nullableNumber(array $body, string $key): ?float {
    if (!array_key_exists($key, $body) || $body[$key] === null || $body[$key] === '') {
        return null;
    }
    if (!is_numeric($body[$key])) {
        respond(400, ['error' => "Invalid {$key}."]);
    }
    return (float)$body[$key];
}

function nullableTrained(array $body, string $key): ?int {
    if (!array_key_exists($key, $body) || $body[$key] === null) {
        return null;
    }
    if ($body[$key] === true) return 1;
    if ($body[$key] === false) return 0;
    respond(400, ['error' => "Invalid {$key}."]);
}

function nullableEnergy(array $body): ?int {
    if (!array_key_exists('dailyEnergy', $body) || $body['dailyEnergy'] === null || $body['dailyEnergy'] === '') {
        return null;
    }
    if (!is_numeric($body['dailyEnergy'])) {
        respond(400, ['error' => 'Invalid dailyEnergy.']);
    }
    $n = (int)$body['dailyEnergy'];
    if ($n < 1 || $n > 10) {
        respond(400, ['error' => 'dailyEnergy must be between 1 and 10.']);
    }
    return $n;
}

function nullableNotes(array $body): ?string {
    if (!array_key_exists('notes', $body) || $body['notes'] === null) {
        return null;
    }
    $notes = trim((string)$body['notes']);
    if ($notes === '') return null;
    return substr($notes, 0, 500);
}

function nullableOffplanMeal(array $body): ?string {
    if (!array_key_exists('offplanMeal', $body) || $body['offplanMeal'] === null) {
        return null;
    }
    $meal = trim((string)$body['offplanMeal']);
    if ($meal === '') return null;
    return substr($meal, 0, 255);
}

function ensureOffplanMealTextColumn(PDO $pdo): void {
    $stmt = $pdo->query("SHOW COLUMNS FROM daily_log LIKE 'offplan_meal'");
    $col = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($col === false) {
        return;
    }
    $type = strtolower((string)$col['Type']);
    if (str_contains($type, 'int')) {
        $pdo->exec('ALTER TABLE daily_log MODIFY COLUMN offplan_meal VARCHAR(255) NULL');
    }
}

function columnExists(PDO $pdo, string $column): bool {
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.columns
         WHERE table_schema = :db AND table_name = :table AND column_name = :column'
    );
    $stmt->execute(['db' => DB_NAME, 'table' => 'daily_log', 'column' => $column]);
    return (int)$stmt->fetchColumn() > 0;
}

function ensureCustomFieldsColumn(PDO $pdo): void {
    if (!columnExists($pdo, 'custom_fields_json')) {
        $pdo->exec('ALTER TABLE daily_log ADD COLUMN custom_fields_json LONGTEXT NULL AFTER notes');
    }
}

function ensureSubmittedAtColumn(PDO $pdo): void {
    if (columnExists($pdo, 'submitted_at')) {
        return;
    }

    $pdo->exec('ALTER TABLE daily_log ADD COLUMN submitted_at DATETIME NULL AFTER custom_fields_json');
    $pdo->exec(
        'UPDATE daily_log
         SET submitted_at = updated_at
         WHERE submitted_at IS NULL
           AND (
             weight_kg IS NOT NULL
             OR steps IS NOT NULL
             OR cardio_calories IS NOT NULL
             OR trained_today IS NOT NULL
             OR (offplan_meal IS NOT NULL AND offplan_meal NOT IN (\'\', \'0\', \'1\'))
             OR daily_energy IS NOT NULL
             OR (notes IS NOT NULL AND TRIM(notes) <> \'\')
             OR (custom_fields_json IS NOT NULL AND TRIM(custom_fields_json) NOT IN (\'\', \'[]\', \'{}\'))
           )'
    );
}

function isCustomFieldKey(string $key): bool {
    return preg_match('/^custom_[a-z0-9]{6,16}$/', $key) === 1;
}

function decodeCustomFields(?string $json): array {
    if ($json === null || $json === '') {
        return [];
    }
    $decoded = json_decode($json, true);
    if (!is_array($decoded)) {
        return [];
    }
    $out = [];
    foreach ($decoded as $key => $value) {
        $key = (string)$key;
        if (!isCustomFieldKey($key)) {
            continue;
        }
        $out[$key] = $value;
    }
    return $out;
}

function sanitizeCustomFieldValue(mixed $value, string $type): mixed {
    if ($value === null || $value === '') {
        return null;
    }

    if ($type === 'toggle') {
        if ($value === true || $value === 1 || $value === '1' || $value === 'yes') {
            return true;
        }
        if ($value === false || $value === 0 || $value === '0' || $value === 'no') {
            return false;
        }
        respond(400, ['error' => 'Invalid toggle value.']);
    }

    if ($type === 'number') {
        if (!is_numeric($value)) {
            respond(400, ['error' => 'Invalid number value.']);
        }
        $n = (float)$value;
        if (!is_finite($n)) {
            respond(400, ['error' => 'Invalid number value.']);
        }
        return $n;
    }

    if ($type === 'textarea') {
        $text = trim((string)$value);
        if ($text === '') {
            return null;
        }
        return substr($text, 0, 500);
    }

    $text = trim((string)$value);
    if ($text === '') {
        return null;
    }
    return substr($text, 0, 255);
}

function loadCustomFieldDefinitions(PDO $pdo, string $userId): array {
    $stmt = $pdo->prepare('SELECT fields_json FROM check_in_form WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch();
    if ($row === false) {
        return [];
    }
    $decoded = json_decode((string)$row['fields_json'], true);
    if (!is_array($decoded)) {
        return [];
    }

    $defs = [];
    foreach ($decoded as $field) {
        if (!is_array($field)) {
            continue;
        }
        $key = trim((string)($field['key'] ?? ''));
        if (!isCustomFieldKey($key)) {
            continue;
        }
        $type = trim((string)($field['type'] ?? 'text'));
        if (!in_array($type, ['number', 'text', 'textarea', 'toggle'], true)) {
            $type = 'text';
        }
        $defs[$key] = $type;
    }
    return $defs;
}

function sanitizeCustomFieldsPayload(PDO $pdo, string $userId, array $body): array {
    if (!array_key_exists('customFields', $body) || !is_array($body['customFields'])) {
        return [];
    }

    $defs = loadCustomFieldDefinitions($pdo, $userId);
    $out = [];
    foreach ($body['customFields'] as $key => $value) {
        $key = (string)$key;
        if (!isset($defs[$key])) {
            continue;
        }
        $out[$key] = sanitizeCustomFieldValue($value, $defs[$key]);
    }
    return $out;
}

function mergeCustomFieldsIntoRow(array $row): array {
    $custom = decodeCustomFields(isset($row['customFieldsJson']) ? (string)$row['customFieldsJson'] : null);
    unset($row['customFieldsJson']);
    foreach ($custom as $key => $value) {
        $row[$key] = $value;
    }
    return $row;
}

function normalizeRow(?array $row): ?array {
    if ($row === false || $row === null) return null;
    if (isset($row['date'])) {
        $row['date'] = substr((string)$row['date'], 0, 10);
    }
    if (array_key_exists('trainedToday', $row) && $row['trainedToday'] !== null) {
        $row['trainedToday'] = (int)$row['trainedToday'] === 1;
    }
    if (array_key_exists('offplanMeal', $row) && $row['offplanMeal'] !== null) {
        $meal = trim((string)$row['offplanMeal']);
        $row['offplanMeal'] = ($meal === '' || $meal === '0' || $meal === '1') ? null : $meal;
    }
    if (array_key_exists('dailyEnergy', $row) && $row['dailyEnergy'] !== null) {
        $row['dailyEnergy'] = (int)$row['dailyEnergy'];
    }
    if (array_key_exists('submittedAt', $row) && $row['submittedAt'] !== null) {
        $row['submittedAt'] = substr((string)$row['submittedAt'], 0, 19);
    }
    return mergeCustomFieldsIntoRow($row);
}

const SELECT_FIELDS = 'date, weight_kg AS weightKg, steps, cardio_calories AS cardioCalories,
  trained_today AS trainedToday, offplan_meal AS offplanMeal, daily_energy AS dailyEnergy, notes,
  custom_fields_json AS customFieldsJson, submitted_at AS submittedAt';

function selectDailyLogSql(string $where = '1=1', string $order = ''): string {
    $sql = 'SELECT ' . SELECT_FIELDS . ' FROM daily_log WHERE ' . $where;
    if ($order !== '') {
        $sql .= ' ORDER BY ' . $order;
    }
    return $sql;
}

try {
    require_once __DIR__ . '/db.php';
    $pdo = gym_tracker_pdo();
    ensureOffplanMealTextColumn($pdo);
    ensureCustomFieldsColumn($pdo);
    ensureSubmittedAtColumn($pdo);
} catch (Throwable $e) {
    respond(500, ['error' => gym_tracker_db_error_message($e)]);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$userId = DEFAULT_USER_ID;
$date = getDateParam();

if ($method === 'GET') {
    try {
        if ($date !== null) {
            $stmt = $pdo->prepare(
                selectDailyLogSql('user_id = :user_id AND date = :date') . ' LIMIT 1'
            );
            $stmt->execute(['user_id' => $userId, 'date' => $date]);
            respond(200, ['entry' => normalizeRow($stmt->fetch() ?: null)]);
        }

        $stmt = $pdo->prepare(selectDailyLogSql('user_id = :user_id', 'date ASC'));
        $stmt->execute(['user_id' => $userId]);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$row) {
            $row = normalizeRow($row);
        }
        unset($row);
        respond(200, ['entries' => $rows]);
    } catch (Throwable $e) {
        respond(500, ['error' => gym_tracker_db_error_message($e)]);
    }
}

if ($method === 'POST') {
    if ($date === null) {
        respond(400, ['error' => 'Missing date query parameter.']);
    }

    if (isFutureDate($date)) {
        respond(400, ['error' => 'You cannot check in for a future date.']);
    }

    try {
        $body = parseJsonBody();
        $weightKg = nullableNumber($body, 'weightKg');
        $steps = nullableNumber($body, 'steps');
        $cardioCalories = nullableNumber($body, 'cardioCalories');
        $trainedToday = nullableTrained($body, 'trainedToday');
        $offplanMeal = nullableOffplanMeal($body);
        $dailyEnergy = nullableEnergy($body);
        $notes = nullableNotes($body);
        $customFields = sanitizeCustomFieldsPayload($pdo, $userId, $body);
        $customFieldsJson = json_encode($customFields, JSON_UNESCAPED_SLASHES);
        if ($customFieldsJson === false) {
            respond(500, ['error' => 'Could not encode custom fields.']);
        }

        if ($weightKg !== null && $weightKg <= 0) {
            respond(400, ['error' => 'weightKg must be > 0.']);
        }
        if ($weightKg !== null && ($weightKg < 25 || $weightKg > 400)) {
            respond(400, ['error' => 'weightKg must be between 25 and 400 kg.']);
        }
        if ($steps !== null && $steps < 0) {
            respond(400, ['error' => 'steps must be >= 0.']);
        }
        if ($cardioCalories !== null && $cardioCalories < 0) {
            respond(400, ['error' => 'cardioCalories must be >= 0.']);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO daily_log (user_id, date, weight_kg, steps, cardio_calories, trained_today, offplan_meal, daily_energy, notes, custom_fields_json, submitted_at, updated_at)
             VALUES (:user_id, :date, :weight_kg, :steps, :cardio_calories, :trained_today, :offplan_meal, :daily_energy, :notes, :custom_fields_json, UTC_TIMESTAMP(), UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE
               weight_kg = VALUES(weight_kg),
               steps = VALUES(steps),
               cardio_calories = VALUES(cardio_calories),
               trained_today = VALUES(trained_today),
               offplan_meal = VALUES(offplan_meal),
               daily_energy = VALUES(daily_energy),
               notes = VALUES(notes),
               custom_fields_json = VALUES(custom_fields_json),
               submitted_at = UTC_TIMESTAMP(),
               updated_at = UTC_TIMESTAMP()'
        );
        $stmt->execute([
            'user_id' => $userId,
            'date' => $date,
            'weight_kg' => $weightKg,
            'steps' => $steps,
            'cardio_calories' => $cardioCalories,
            'trained_today' => $trainedToday,
            'offplan_meal' => $offplanMeal,
            'daily_energy' => $dailyEnergy,
            'notes' => $notes,
            'custom_fields_json' => $customFieldsJson,
        ]);

        $out = $pdo->prepare(
            selectDailyLogSql('user_id = :user_id AND date = :date') . ' LIMIT 1'
        );
        $out->execute(['user_id' => $userId, 'date' => $date]);
        respond(200, ['entry' => normalizeRow($out->fetch() ?: null)]);
    } catch (Throwable $e) {
        respond(500, ['error' => gym_tracker_db_error_message($e)]);
    }
}

respond(405, ['error' => 'Method not allowed.']);
