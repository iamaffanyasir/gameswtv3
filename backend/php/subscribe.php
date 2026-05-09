<?php
require_once __DIR__ . '/config.php';

$data = jsonInput();
$gameId = isset($data['game_id']) ? (int)$data['game_id'] : null;

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Not authenticated']);
    exit;
}

$userId = (int)$_SESSION['user_id'];

try {
    $pdo = getPDO();

    // Create a subscription row. For now, subscriptions are simple and do not expire.
    $stmt = $pdo->prepare('INSERT INTO subscriptions (user_id, game_id, active, started_at, expires_at) VALUES (?, ?, 1, NOW(), NULL)');
    $stmt->execute([$userId, $gameId]);

    echo json_encode(['ok' => true, 'subscription_id' => (int)$pdo->lastInsertId()]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Server error', 'detail' => $e->getMessage()]);
}
