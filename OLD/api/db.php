<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

function gym_tracker_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $pdo = new PDO(
        'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
        DB_USER,
        DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );

    return $pdo;
}

function gym_tracker_db_error_message(Throwable $e): string {
    if (!defined('API_DEBUG') || !API_DEBUG) {
        return 'Database error.';
    }
    return 'Database error: ' . $e->getMessage();
}
