<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/chat.php';

// Чёрный список — /api/block.php (логика в api/lib/blocks.php)
//
//   GET                               — мой список
//   POST {"user":"<id>","block":true}  — заблокировать
//   POST {"user":"<id>","block":false} — разблокировать
//
// Кнопки в шапке чата (js/chat-page.js) и в профиле (js/profile-page.js).

function handle_block(PDO $pdo, string $me, string $method, array $in, int $now): array {
    if ($method === 'GET') {
        if ($me === '') { return [401, ['ok' => false, 'error' => 'not_logged_in']]; }
        return [200, ['ok' => true, 'ready' => blocks_ready($pdo), 'items' => block_list($pdo, $me, $now)]];
    }
    $user = isset($in['user']) && (is_string($in['user']) || is_int($in['user'])) ? (string)$in['user'] : '';
    $on   = !isset($in['block']) || $in['block'] !== false;
    return block_set($pdo, $me, $user, $on, $now);
}

if (!defined('TESTING')) {
    header('Cache-Control: no-store');
    $method = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' ? 'GET' : 'POST';
    if ($method === 'POST') { require_post(); }
    start_site_session();

    $me = chat_me($_SESSION);
    if ($method === 'POST' && $me !== '' && !rate_limit_allow('block', $me, 120, 3600, time())) {
        json_out(['ok' => false, 'error' => 'rate_limited'], 429);
        exit;
    }
    [$status, $payload] = handle_block(db(), $me, $method, $method === 'POST' ? read_json_body() : [], time());
    json_out($payload, $status);
}
