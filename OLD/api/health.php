<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/cors.php';
gym_tracker_handle_cors();

require_once __DIR__ . '/config.php';

$checks = [
    'php' => true,
    'config' => true,
    'database' => false,
    'tables' => [],
];

try {
    require_once __DIR__ . '/db.php';
    $pdo = gym_tracker_pdo();
    $checks['database'] = true;

    $required = ['daily_log', 'training_day_meals', 'ingredient_catalog', 'supplements', 'check_in_form', 'cardio_targets', 'app_theme', 'coaching_roadmap'];
    foreach ($required as $table) {
        $stmt = $pdo->prepare(
            'SELECT COUNT(*) AS c FROM information_schema.tables
             WHERE table_schema = :db AND table_name = :table'
        );
        $stmt->execute(['db' => DB_NAME, 'table' => $table]);
        $exists = (int)$stmt->fetchColumn() > 0;
        $count = null;
        if ($exists) {
            $count = (int)$pdo->query("SELECT COUNT(*) FROM `$table`")->fetchColumn();
        }
        $checks['tables'][$table] = ['exists' => $exists, 'rows' => $count];
    }

    http_response_code(200);
    echo json_encode(['ok' => true, 'checks' => $checks], JSON_UNESCAPED_SLASHES);
} catch (Throwable $e) {
    http_response_code(500);
    $msg = (defined('API_DEBUG') && API_DEBUG) ? $e->getMessage() : 'Health check failed.';
    echo json_encode(['ok' => false, 'error' => $msg, 'checks' => $checks], JSON_UNESCAPED_SLASHES);
}
