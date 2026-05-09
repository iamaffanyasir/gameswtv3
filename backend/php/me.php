<?php
require_once __DIR__ . '/config.php';

if (empty($_SESSION['user_id'])) {
    http_response_code(200);
    echo json_encode(['user' => null]);
    exit;
}

$pdo = getPDO();
$stmt = $pdo->prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');
$stmt->execute([ (int)$_SESSION['user_id'] ]);
$user = $stmt->fetch();

echo json_encode(['user' => $user ?: null]);
