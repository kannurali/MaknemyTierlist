<?php
require_once __DIR__ . '/_bootstrap.php';
require_once __DIR__ . '/lib/chess_bot.php';

// Судья партии против Stockfish (api/lib/chess_bot.php). Партия не хранится:
// POST {"moves": ["e2e4", "e7e5", …]} — все ходы от начальной позиции →
// {"ok": true, fen, turn, moves, san, last, check, legal, status, result,
// reason, winner} — как у партий чат-менеджера (cm_chess_view), без игроков
// и часов. 422 {"error": "illegal", "at": N} — N-й ход нельзя сделать;
// 400 — не тот запрос; 429 — слишком часто.
//
// Входа не требует: доска работает и в браузере, без Telegram (как змейка).
// Лимит — по адресу: партия — это до ~150 запросов (ход игрока и ход бота).

const CHESS_BOT_CALLS_PER_HOUR = 1800;

// [код, тело] — без глобального состояния, чтобы тест звал её напрямую.
function chess_bot_api(array $body, callable $allow): array {
    $moves = $body['moves'] ?? null;
    if (!is_array($moves)) { return [400, ['ok' => false, 'error' => 'bad']]; }
    if (!$allow()) { return [429, ['ok' => false, 'error' => 'rate']]; }
    $s = chess_bot_state($moves);
    if (!$s['ok']) { return [($s['error'] ?? '') === 'illegal' ? 422 : 400, $s]; }
    return [200, $s];
}

if (!defined('TESTING')) {
    header('Cache-Control: no-store');
    require_post();
    $allow = function (): bool {
        return rate_limit_allow('chess_bot', client_ip(), CHESS_BOT_CALLS_PER_HOUR, 3600, time());
    };
    [$code, $out] = chess_bot_api(read_json_body(), $allow);
    json_out($out, $code);
}
