<?php
declare(strict_types=1);

function roadmapEffectiveDate(): string
{
    $dev = $_SERVER['HTTP_X_DEV_DATE'] ?? '';
    if (is_string($dev) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dev) === 1) {
        return $dev;
    }
    return date('Y-m-d');
}

function roadmapMondayOnOrBefore(string $date): string
{
    $dt = new DateTimeImmutable($date);
    $day = (int)$dt->format('N');
    if ($day !== 1) {
        $dt = $dt->modify('-' . ($day - 1) . ' days');
    }
    return $dt->format('Y-m-d');
}

function roadmapWeekStartForDate(string $roadmapStartDate, ?string $date = null): string
{
    $start = roadmapMondayOnOrBefore($roadmapStartDate);
    $date = $date ?? roadmapEffectiveDate();
    $startDt = new DateTimeImmutable($start);
    $dateDt = new DateTimeImmutable($date);
    if ($dateDt < $startDt) {
        return $start;
    }
    $days = (int)$startDt->diff($dateDt)->days;
    $weekIndex = intdiv($days, 7);
    return $startDt->modify('+' . ($weekIndex * 7) . ' days')->format('Y-m-d');
}

function roadmapComputeMealTotals(array $meals, PDO $pdo): array
{
    $ingredientIds = [];
    foreach ($meals as $meal) {
        if (!is_array($meal)) {
            continue;
        }
        foreach ($meal['rows'] ?? [] as $row) {
            if (!is_array($row)) {
                continue;
            }
            $id = (int)($row['ingredientId'] ?? 0);
            if ($id > 0) {
                $ingredientIds[$id] = true;
            }
        }
    }

    $catalog = [];
    if (count($ingredientIds) > 0) {
        $placeholders = implode(',', array_fill(0, count($ingredientIds), '?'));
        $stmt = $pdo->prepare(
            "SELECT id, kcal_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g
             FROM ingredient_catalog WHERE id IN ($placeholders)"
        );
        $stmt->execute(array_keys($ingredientIds));
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $catalog[(int)$row['id']] = $row;
        }
    }

    $totals = ['calories' => 0.0, 'protein' => 0.0, 'carbs' => 0.0, 'fat' => 0.0];
    foreach ($meals as $meal) {
        if (!is_array($meal)) {
            continue;
        }
        foreach ($meal['rows'] ?? [] as $row) {
            if (!is_array($row)) {
                continue;
            }
            $id = (int)($row['ingredientId'] ?? 0);
            $grams = (float)($row['weightGrams'] ?? 0);
            if ($id <= 0 || $grams <= 0 || !isset($catalog[$id])) {
                continue;
            }
            $ing = $catalog[$id];
            $ratio = $grams / 100;
            $totals['calories'] += $ratio * (float)$ing['kcal_per_100g'];
            $totals['protein'] += $ratio * (float)$ing['protein_per_100g'];
            $totals['carbs'] += $ratio * (float)$ing['carbs_per_100g'];
            $totals['fat'] += $ratio * (float)$ing['fat_per_100g'];
        }
    }

    return [
        'calories' => (int)round($totals['calories']),
        'protein' => (int)round($totals['protein']),
        'carbs' => (int)round($totals['carbs']),
        'fat' => (int)round($totals['fat']),
    ];
}

function roadmapDefaultRoadmap(): array
{
    return [
        'startDate' => roadmapMondayOnOrBefore(roadmapEffectiveDate()),
        'weekCount' => 52,
        'weeks' => [],
    ];
}

function roadmapLoad(PDO $pdo, string $userId): array
{
    $stmt = $pdo->prepare('SELECT roadmap_json FROM coaching_roadmap WHERE user_id = :user_id LIMIT 1');
    $stmt->execute(['user_id' => $userId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($row === false) {
        return roadmapDefaultRoadmap();
    }
    $decoded = json_decode((string)$row['roadmap_json'], true);
    if (!is_array($decoded)) {
        return roadmapDefaultRoadmap();
    }
    return $decoded;
}

function roadmapSave(PDO $pdo, string $userId, array $roadmap): void
{
    $json = json_encode($roadmap, JSON_UNESCAPED_SLASHES);
    if ($json === false) {
        return;
    }

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS coaching_roadmap (
            user_id VARCHAR(64) NOT NULL PRIMARY KEY,
            roadmap_json LONGTEXT NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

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
}

/**
 * Push training day meal macros into the coaching roadmap week that contains today.
 */
function syncTrainingMealsToCoachingRoadmap(PDO $pdo, string $userId, array $meals): bool
{
    $totals = roadmapComputeMealTotals($meals, $pdo);
    if ($totals['calories'] <= 0) {
        return false;
    }

    $roadmap = roadmapLoad($pdo, $userId);
    $startDate = trim((string)($roadmap['startDate'] ?? ''));
    if ($startDate === '') {
        $startDate = roadmapMondayOnOrBefore(roadmapEffectiveDate());
        $roadmap['startDate'] = $startDate;
    }

    $weekStart = roadmapWeekStartForDate($startDate);
    $today = roadmapEffectiveDate();

    if (!isset($roadmap['weeks']) || !is_array($roadmap['weeks'])) {
        $roadmap['weeks'] = [];
    }

    $existing = $roadmap['weeks'][$weekStart] ?? [
        'phase' => 'fat_loss',
        'trainingDays' => 5,
        'notes' => '',
    ];

    $prevSnap = is_array($existing['mealSnapshot'] ?? null) ? $existing['mealSnapshot'] : [];

    $roadmap['weeks'][$weekStart] = array_merge($existing, [
        'mealSnapshot' => [
            'capturedAt' => $weekStart,
            'updatedAt' => $today,
            'training' => $totals,
            'rest' => $prevSnap['rest'] ?? null,
        ],
    ]);

    roadmapSave($pdo, $userId, $roadmap);
    return true;
}

function roadmapSanitizeCardioTargets(array $targets): array
{
    return [
        'stepsTarget' => max(0, (int)($targets['stepsTarget'] ?? 0)),
        'cardioCalories' => max(0, (int)($targets['cardioCalories'] ?? 0)),
        'cardioSessions' => max(0, (int)($targets['cardioSessions'] ?? 0)),
    ];
}

/**
 * Push Cardio & Steps settings into the coaching roadmap week that contains today.
 */
function syncCardioTargetsToCoachingRoadmap(PDO $pdo, string $userId, array $targets): bool
{
    $targets = roadmapSanitizeCardioTargets($targets);

    $roadmap = roadmapLoad($pdo, $userId);
    $startDate = trim((string)($roadmap['startDate'] ?? ''));
    if ($startDate === '') {
        $startDate = roadmapMondayOnOrBefore(roadmapEffectiveDate());
        $roadmap['startDate'] = $startDate;
    }

    $weekStart = roadmapWeekStartForDate($startDate);
    $today = roadmapEffectiveDate();

    if (!isset($roadmap['weeks']) || !is_array($roadmap['weeks'])) {
        $roadmap['weeks'] = [];
    }

    $existing = $roadmap['weeks'][$weekStart] ?? [
        'phase' => 'fat_loss',
        'trainingDays' => 5,
        'notes' => '',
    ];

    $roadmap['weeks'][$weekStart] = array_merge($existing, [
        'targetsSnapshot' => array_merge($targets, [
            'capturedAt' => $weekStart,
            'updatedAt' => $today,
        ]),
    ]);

    roadmapSave($pdo, $userId, $roadmap);
    return true;
}
